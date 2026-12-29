import "./style.css";

const form = document.querySelector("#controls");
const clientToken = import.meta.env.VITE_BANUBA_CLIENT_TOKEN?.trim();
const start = document.querySelector("#start");
const stop = document.querySelector("#stop");
const status = document.querySelector("#status");
const original = document.querySelector("#original");
const tabs = [...document.querySelectorAll('[role="tab"]')];
const trackingStatus = document.querySelector("#tracking-status");

let session;
let activeTab = tabs[0];
let starting = false;

function setStarting(value) {
  starting = value;
  for (const tab of tabs) {
    if (value) tab.setAttribute("aria-disabled", "true");
    else tab.removeAttribute("aria-disabled");
  }
}

function selectTab(tab) {
  if (starting || activeTab === tab) return;
  activeTab = tab;
  for (const item of tabs) {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute("aria-controls")).hidden = !selected;
  }
  tab.focus();
  if (session) void closeSession("Camera is off. Select Start camera to try this demo.");
  else if (!start.disabled) showStatus("Camera is off.");
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const target = {
      ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
      ArrowRight: tabs[(index + 1) % tabs.length],
      Home: tabs[0],
      End: tabs.at(-1),
    }[event.key];
    if (target) {
      event.preventDefault();
      selectTab(target);
    }
  });
}

function showStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}

if (clientToken) {
  start.disabled = false;
} else {
  showStatus("Banuba is not configured. Set VITE_BANUBA_CLIENT_TOKEN and restart the dev server or rebuild the site.", true);
}

function formatError(error) {
  return error instanceof Error ? error.message : String(error);
}

async function closeSession(message, error = false) {
  stop.disabled = true;
  const { controller, stream, player, dom, output } = session;
  session = undefined;
  output.hidden = true;
  trackingStatus.textContent = "";
  controller.abort();
  stream?.getTracks().forEach((track) => track.stop());
  original.srcObject = null;

  try {
    dom?.unmount(output);
    await player?.destroy();
    showStatus(message, error);
  } catch (cleanupError) {
    showStatus(`${message} SDK cleanup failed: ${formatError(cleanupError)}`, true);
  } finally {
    start.disabled = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (session) return;

  if (!clientToken) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    showStatus("Camera access requires localhost or HTTPS in a supported browser.", true);
    return;
  }

  const tracking = activeTab.id === "tracking-tab";
  const output = document.querySelector(tracking ? "#tracking-output" : "#cutout");
  const current = { controller: new AbortController(), output };
  session = current;
  setStarting(true);
  start.disabled = true;
  let step = "load the SDK";
  try {
    showStatus("Loading the Banuba SDK…");
    const { createPlayer, Dom, MediaStream: CameraInput, applyCutout, applyFaceTracking } = await import("./webar.js");
    step = "initialize Banuba WebAR; check that your token is valid for this origin";
    showStatus("Initializing Banuba WebAR…");
    const player = await createPlayer(clientToken);
    current.player = player;
    if (tracking) {
      step = "prepare face tracking; check that your token supports face tracking";
      showStatus("Loading the face tracking model…");
      await applyFaceTracking(player, (hasFace) => {
        const message = hasFace ? "Face detected." : "No face detected. Look toward the camera.";
        if (trackingStatus.textContent !== message) trackingStatus.textContent = message;
      });
    } else {
      step = "prepare background removal; check that your token includes Virtual Background";
      showStatus("Loading the segmentation model…");
      await applyCutout(player);
    }

    step = "start the camera";
    showStatus("Allow camera access in your browser…");
    current.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      audio: false,
    });
    current.stream.getVideoTracks()[0].addEventListener("ended", () => {
      if (session === current && !stop.disabled) {
        void closeSession("The browser ended camera access.", true);
      }
    }, { signal: current.controller.signal });
    if (!tracking) {
      original.srcObject = current.stream;
      await original.play();
    }

    step = tracking ? "render face tracking" : "render the cutout";
    showStatus(tracking ? "Starting face tracking…" : "Applying background removal…");
    player.use(new CameraInput(current.stream));
    current.dom = Dom;
    const firstFrame = AbortSignal.timeout(15000);
    await new Promise((resolve, reject) => {
      firstFrame.addEventListener("abort", () => {
        reject(new Error("No processed frame arrived within 15 seconds."));
      }, { once: true });
      player.addEventListener("framerendered", resolve, { once: true, signal: firstFrame });
      Dom.render(player, output);
    });

    output.hidden = false;
    stop.disabled = false;
    showStatus(tracking ? "Camera is on. Face tracking is running." : "Camera is on. Compare the original with the cutout.");
  } catch (error) {
    await closeSession(`Could not ${step}. ${formatError(error)}`, true);
  } finally {
    setStarting(false);
  }
});

stop.addEventListener("click", () => void closeSession("Camera is off."));
