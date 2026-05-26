/**
 * Author: Matěj Pěta
 * Brief: Helper functions used across multiple modules
 * 
 */

import path from "path";
import fs from 'fs';


let rootDir: string | null = null;

export function initRootDir() {
    // Slightly unconventional way to go about this
    rootDir = path.resolve(__dirname, "..", "..", "..");
    
}


export function getPaths() {
    if(!rootDir) {
        initRootDir();
    }
    if(!rootDir) {
        throw new Error("Root dir was not initialized!");
    }

    return {
    STIMULI_DELIVERY_EXT_DATA: path.join(rootDir, 'data', 'stimulidelivery', 'externalSpeakerMedia'),
    STIMULI_DELIVERY_INT_DATA: path.join(rootDir, 'data', 'stimulidelivery', 'internalSpeakerMedia'),
    ADSCRAPE_DATA: path.join(rootDir, 'data', 'adscrape'),
    ADSCRAPE_DEBUG_DATA: path.join(rootDir, 'data', 'adscrape-debug'),
    CLASSIFICATION_DATA: path.join(rootDir, 'data', 'classification'),
    CONTENT_DATA: path.join(rootDir, 'data', 'contentscrape'),
    BASE_DATA: path.join(rootDir, 'data'),
    ADSCRAPE: path.join(rootDir, 'apps', 'adscrape')
    }
};

// Helper function that adds a timeout to a promise specified by the first parameter
// Returns the winning promise which is null in case of the timeout.
export function timedPromise<T>(promise: Promise<T>, timeout: number = 1000): Promise<T | null> {
    let timer: NodeJS.Timeout;
    const timedPromise = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
            resolve(null);
        }
            , timeout);
    } 
    );

    return Promise.race([
        promise.catch(() => null).finally(() => clearTimeout(timer)),
        timedPromise
    ]);
}


 // Helper function that saves data to file in JSON
 export function saveData(data: unknown[], filepath: string) {
    try {
        
    const folderPath = path.dirname(filepath);
    if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
        }
        console.log("Writing to:", filepath);
        fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
        console.log(`${data.length} records written into ${filepath}`);
        
    } catch (error) {
        throw new Error("Couldn't save data to file", { cause: error });
    }
}

// Helper function that reads data from file in json
export function readData(filepath: string): unknown[] {
    try {
        if (!fs.existsSync(filepath)) {
            console.warn("File not found:", filepath);
            return [];
        }
        //console.log("Reading local data from:", filepath);
        const fileContent = fs.readFileSync(filepath, 'utf-8');
        return JSON.parse(fileContent) as unknown[];
    } catch (error) {
        throw new Error("Couldn't read data from file", { cause: error });
    }
}

export function readDataFiles<T>(inDirPath: string, parseTech: (filepath: string) => T, outDirPath?: string): 
{name: string, data: T}[] {
    
const outFiles: {name :string, data:T}[] = [];

    try {

        if (!fs.existsSync(inDirPath)) {
            throw new Error("Could not find the input data directory");
        }

        // Load the data-in folder
        const dataInDirContents = fs.readdirSync(path.resolve(inDirPath), {withFileTypes: true});
        const dataInFiles = dataInDirContents.filter(file => file.isFile() && file.name.endsWith('.json'));
        let dataInFileNames = dataInFiles.map(file => file.name);
  
        if(outDirPath){
            if (!fs.existsSync(outDirPath)) {
                fs.mkdirSync(outDirPath, { recursive: true });
            }
            
            
            // Load the data-out folder
            const dataOutDirContents = fs.readdirSync(path.resolve(outDirPath), {withFileTypes: true});
            const dataOutFiles = dataOutDirContents.filter(file => file.isFile() && file.name.endsWith('.json'));
            const dataOutFileNames = dataOutFiles.map(file => file.name);
            
            // Skip any file that has already been resolved
            dataInFileNames = dataInFileNames.filter(file => !dataOutFileNames.includes(file));
        }

        
        for (const dataInFileName of dataInFileNames) {
            try{
                const filePath = path.join(inDirPath, dataInFileName);
                outFiles.push({
                    name: dataInFileName,
                    data: parseTech(filePath)
                })
            } catch {
                throw new Error(`Failed to read or parse ${dataInFileName}`);
            }
        }   
    }
    catch (e) {
        throw new Error("Could not read data", {cause: e});
    }

    return outFiles;
}

/***** Time-stamp logic *****/

/**
 * Pads with zeros until its 2 ciphers
 * @param num Number to pad
 * @returns Padded number
 */
function padZeros (num:number): string {
    return num.toString().padStart(2, '0');
}

/**
 * Creates a timestamp for the current time
 * @returns Timestamp in a YYYY-MM-DD, HH-MM format
 */
function timestamp (): _Date {
    const dateInfo = new Date();

    const day = [
            dateInfo.getFullYear(),
            padZeros(dateInfo.getMonth() + 1),
            padZeros(dateInfo.getDate())
        ].join("-");
    
    const time = [
            padZeros(dateInfo.getHours()),
            padZeros(dateInfo.getMinutes()),
        ].join("-")

    return {
        day: day,
        time: time
    }
};



interface _Date {
        day: string,
        time: string
}

interface runStamp {
    date: _Date,
    key: string
}

/**
 * Singleton that carries a single timestamp throughout the program's runtime
 */
export const runMarker: { runId: runStamp | null} = {
    runId: null
};

/**
 * Function initializing the singleton for this run
 */
export function initRunMarker() {
    const key = Math.random().toString(36).substring(2, 5);
    const stamp = {
        date: timestamp(),
        key: key,
    }

    runMarker.runId = stamp; 
}

/**
 * Adds the protocol to an address, while checking if it is a valid address in the first place
 * @param address address to normalize
 * @returns normalized address
 */
export function normalizeUrl(address: string): string {
    try {
        if (!address.startsWith("https://")) {
            address.concat("https://",address);
        }
        return new URL(address).href;
    } catch {
        throw new Error(`${address} is not a valid URL`);
    }
}


export function errorLog(err: unknown, depth:number = 0) {
    const indent:string = "  ".repeat(depth);

    if(!(err instanceof Error)) {
        console.error(err);
        return
    }

    if(depth == 0){
        console.error(`${indent}${err.name}: ${err.message.split('\n')[0]}`);
    }
    

    if(err.cause && (err.cause instanceof Error)) {
        //console.error(`${indent}[Cause]: ${err.cause.name}: ${err.cause.message.split('\n')[0]}`);
        console.error(`${indent}[Cause]: ${err.cause.name}: ${err.cause.message}`);
        errorLog(err.cause, depth + 1);
    } else if(err.stack) {
        const stackLines = err.stack.split("\n").filter(row => row.trim().startsWith('at')); // Includes the message and name again
        console.error(`${indent}${stackLines.join("\n" + indent)}`);
    }
}