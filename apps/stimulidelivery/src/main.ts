/**********************************************
 * Author: Matěj Pěta
 * Brief: Script used to feed audio to the mobile devices, utilizes both external speaker and the internal speaker of a mobile phone
 *********************************************/

import { getPaths, initRootDir } from "@bakalarka/utils";
import { DeviceManager } from "./DeviceManager";
import path from "path";
import { AudioPlayer } from "./AudioPlayer";


const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));


/**
 * The main program loop of the stimuli delivery application
 */
async function main() {
    try {

        initRootDir();
        const deviceManager = new DeviceManager();
        deviceManager.connect();
        deviceManager.prepSpace();
        deviceManager.transferMedia();
        
        // Play from the external speaker
        const endMobileMedia = () => {
            deviceManager.adbShell(`cmd media_session dispatch pause`);
        };


        const extFilename = path.join(getPaths().STIMULI_DELIVERY_EXT_DATA, 'Fashion-Dialogue-A-English.mp3') //.
        const AP = new AudioPlayer();
        AP.init(extFilename, endMobileMedia);

        
        // Play from the internal speaker
        deviceManager.adbShell(`am start -a android.intent.action.VIEW -d "file:///sdcard/EavesdroppingMedia/Fashion-Dialogue-B-English.mp3" -t "audio/mp3"`); 

        await delay(500); // Small delay for better sync
        AP.resume();

        process.on("SIGINT", () => {
            console.log("Caught SIGINT (Ctrl+C)");
            endMobileMedia();
            process.exit();
        });

    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

void main();