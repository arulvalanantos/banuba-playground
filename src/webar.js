import { Dom, Effect, isBrowserSupported, MediaStream, Module, Player } from "@banuba/webar/dist/BanubaSDK.browser.esm.js";
import data from "@banuba/webar/BanubaSDK.data?url";
import wasm from "@banuba/webar/BanubaSDK.wasm?url";
import simd from "@banuba/webar/BanubaSDK.simd.wasm?url";
import background from "@banuba/webar/background.zip?url";
import faceTracker from "@banuba/webar/face_tracker.zip?url";
import { strToU8, zipSync } from "fflate";

export { Dom, MediaStream };

export async function createPlayer(clientToken) {
  if (!isBrowserSupported()) {
    throw new Error("This browser does not support Banuba WebAR. Try an up-to-date browser with WebGL 2 enabled.");
  }

  return Player.create({
    clientToken,
    locateFile: {
      "BanubaSDK.data": data,
      "BanubaSDK.wasm": wasm,
      "BanubaSDK.simd.wasm": simd,
    },
  });
}

export async function applyCutout(player) {
  await player.addModule(new Module(faceTracker), new Module(background));
  const config = {
    scene: "Background",
    assets: {
      images: {
        camera: { type: "procedural_texture", sort: -1, algorithm: "camera_composer" },
      },
    },
    script: { type: "latest", entry_point: "config.js" },
  };
  const archive = zipSync({
    "config.json": strToU8(JSON.stringify(config)),
    "config.js": strToU8("require('bnb_js/background').transparency(1);"),
  });
  await activateEffect(player, new Effect(new Blob([archive], { type: "application/zip" })));
}

export async function applyFaceTracking(player, onFace) {
  await player.addModule(new Module(faceTracker));
  const effect = new Effect(`${import.meta.env.BASE_URL}DebugWireframe.zip`);
  await activateEffect(player, effect);
  player.addEventListener(Player.FRAME_DATA_EVENT, ({ detail }) => {
    onFace(Boolean(detail.get("frxRecognitionResult.faces.0.hasFace")));
  });
}

async function activateEffect(player, effect) {
  // The SDK can leave applyEffect pending when the effect fails to activate.
  let timeout;
  try {
    await Promise.race([
      player.applyEffect(effect),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error("The effect did not activate.")), 15000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}
