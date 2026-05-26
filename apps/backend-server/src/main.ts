/**********************************************
 * Author: Matěj Pěta
 * Brief: The backend application, managing routes between the website interface and the individual pipeline modules
 *********************************************/

import express from "express";
import cors from "cors"
import { createConnectTunnelRoute, createDisconnectTunnelRoute, createScrcypeRoute, createStatusRoute } from "./adscrapeStatusRoutes";
import { socketManager } from "./webSocketManager";
import { createAdscrapeRoute } from "./adscrapeRoute";
import { createContentscrapeRoute } from "./contentScrapeRoute";
import { createClassificationRoute } from "./classificationRoute";
import { createDbRoutes } from "./dbRoutes";

const app = express();

app.use(cors());
app.use(express.json());

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});

socketManager.init(4321);

app.use(createStatusRoute());
app.use(createScrcypeRoute());
app.use(createConnectTunnelRoute());
app.use(createDisconnectTunnelRoute());
app.use(createAdscrapeRoute());
app.use(createContentscrapeRoute());
app.use(createClassificationRoute());
app.use(createDbRoutes());



/**
 * Hijacking the write function to share log information over the websocket as well.
 */
const originalStdout = process.stdout.write.bind(process.stdout);
process.stdout.write = ((...args: Parameters<typeof process.stdout.write>) => {
    const [chunk] = args;
    originalStdout(...args);
    socketManager.send('log',chunk.toString())
    return true;
}) as typeof process.stdout.write;
