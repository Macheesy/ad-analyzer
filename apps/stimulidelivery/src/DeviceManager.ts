/**
 * Author: Matěj Pěta
 * Brief: Device manager class, manages adb connection and correct media transfer to the device
 */

import { execSync } from "child_process";
import path from "path";
import fs from "fs";
import { getPaths } from "@bakalarka/utils";


export class DeviceManager {

    remoteInternalMediaPath: string = "";
    localInternalMediaPath: string = getPaths().STIMULI_DELIVERY_INT_DATA;

    // Returns an array of connected device IDs
    public checkDevices(): string[] {
        try {
            const result = execSync("adb devices", { encoding: "utf-8" });

            const lines = result.split("\n").filter(line => line.trim() !== "");

            // remove the header line
            lines.shift();

            // extract only device IDs, which are after the first tab
            const devices: string[] = lines.map(line => line.split("\t")[0]).filter((id): id is string => typeof id == 'string' && id !== "");

            return devices;

        } catch (error) {
            throw new Error("Couldn't check connected adb devices", { cause: error });
        }
    }

    public prepSpace(): void {

        try {
            // Resolve external storage
            const external_storage = "/storage/emulated/0" //this.adbShell("echo $EXTERNAL_STORAGE").trim();
            const folder = "EavesdroppingMedia";
            if (external_storage) {
                this.remoteInternalMediaPath = path.posix.join(external_storage,folder);
            } else {
                throw new Error("Couldn't find external storage");
            }
            console.log(`External storage at: ${this.remoteInternalMediaPath}`);

            // Check if the external storage has more than 60mb? to spare
            const dfResult = this.adbShell(`df ${external_storage}`);
            const dfLines = dfResult.split('\n')
            const dfColumns = dfLines[1]?.trim().split(/\s+/);
            const available = dfColumns?.[3] ?? 0;
            if (!(Number(available) > 60000)){
                throw new Error("Not enough disk storage (100 mb)");
            }

            // Create the folder
            this.adbShell("mkdir -p " + this.remoteInternalMediaPath);
            try {
                this.adbShell("ls " + this.remoteInternalMediaPath);
            }
            catch {
                throw new Error("Failed to create the media folder");
            }
        }
        catch (e) {
            throw new Error("Failed to prepare space", {cause: e})
        }
        

    }

    public adbShell(command: string) {
        return execSync('adb shell "'+ command + '"', {encoding : 'utf-8'});
    }

    // Initiliazises ADB connection, throws an error if no devices are connected.
    private initADB() {
        try {
            const devices = this.checkDevices();
            if (devices.length === 0) {
                throw new Error("No devices connected.");
            }
            console.log("Device(s) detected:", devices);
        }
        catch (error) {
            throw new Error("Failed to initialize ADB", {cause: error});
        }
    }

    public connect() {
        try {
            this.initADB();
            console.log("Device connected successfully.");
        } catch (error) {
            throw new Error("DeviceManager failed to connect", {cause: error});
        }
    }

    public transferMedia() {
        try {
        
            // Check the internalSpeakerMedia folder, and obtain all file names
            if (!fs.existsSync(this.localInternalMediaPath)){
                throw new Error(`The "${this.localInternalMediaPath}" folder does not exist`);
            }

            const mediaFolderContents = fs.readdirSync(this.localInternalMediaPath, {withFileTypes: true});
            const mp3Files = mediaFolderContents.filter(file => file.name.split('.')[1] == 'mp3');
            let mp3FileNames = mp3Files.map(file => file.name);

            // Check the remote media folder and obtain file names (in case they didn't get to delete)
            const remoteMediaFolderContents = this.adbShell(`ls ${this.remoteInternalMediaPath}`).trim().split('\r\n');

            // Don't resend files already there
            mp3FileNames = mp3FileNames.filter(mp3File => !remoteMediaFolderContents.includes(mp3File));

            console.log(`MP3 Files in ${this.localInternalMediaPath}: ${mp3FileNames.join(", ")}`);

            // Push the files over
            for (const mp3File of mp3FileNames) {
                const localFilePath = path.join(this.localInternalMediaPath, mp3File);
                const remoteFilePath = path.posix.join(this.remoteInternalMediaPath, mp3File);
                execSync(`adb push "${localFilePath}" "${remoteFilePath}"`);
            }


        }
        catch (e) {
            throw new Error("Failed to transfer media over", {cause: e})
        }
        
    }

    public async close(): Promise<void> {} // TODO:

}

