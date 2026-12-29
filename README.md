# Banuba WebAR Lab

This local web app uses the [Banuba Virtual Background API](https://docs.banuba.com/far-sdk/effects/virtual_background/) to remove the background from a live webcam feed. It displays the unmodified camera next to the processed cutout. The checkerboard is behind the transparent output and is not part of the video.

## Run it

1. Get a [Banuba WebAR trial token](https://www.banuba.com/face-filters-sdk). Request **Virtual Background** explicitly and make sure the token allows the local origin if it is origin-restricted.
2. Copy `.env.example` to `.env.local` and set `VITE_BANUBA_CLIENT_TOKEN` to your WebAR token. Do not commit `.env.local`.
3. With Node.js 22.12+ installed, run `npm ci` and `npm run dev`. Open the localhost URL printed by Vite in a browser with WebGL 2, click **Start camera**, and allow camera access.
4. In **Background Removal**, move within the frame: the left panel should show your room and the right panel should show your silhouette over the checkerboard.
5. Select **Face Tracking** and click **Start camera** again. The live preview draws a mesh over your face and reports when a face is detected. This uses Banuba's [DebugWireframe sample effect](https://docs.banuba.com/far-sdk/generated/effects/DebugWireframe.zip) and the [face landmarks API](https://docs.banuba.com/far-sdk/tutorials/development/guides/landmarks/). It does not require Virtual Background.

Click **Stop camera** or switch tabs to release the webcam. The app requests video only and does not upload camera frames.

## Deploy to Netlify

1. Import the repository as a Netlify site. `netlify.toml` sets Node.js 24, the build command (`npm run build`), and the publish directory (`dist`).
2. In the site's environment variables, add `VITE_BANUBA_CLIENT_TOKEN` and make it available to **Builds** for the deploy context you use.
3. Trigger a deploy. If the token is origin-restricted, ensure it allows the site's HTTPS origin. After changing the variable, redeploy so Vite picks it up.
4. Open the deployed site, allow camera access, and check both tabs.

**The WebAR client token is public to visitors.** Vite embeds it in the JavaScript bundle so Banuba can run in the browser. Setting it as an environment variable keeps it out of source control, not out of the browser. Use a WebAR client token, restrict its allowed origins where supported, and never use a private server credential here.

Run `npm run build` for a production bundle or `npm run preview` to serve that bundle locally.
