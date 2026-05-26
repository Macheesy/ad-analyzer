/**********************************************
 * Author: Matěj Pěta
 * Brief: Helper functions for the content scrape module
 *********************************************/

import { AdvertisementMetaFile } from '@bakalarka/types';

/**
 * Function that ensures that input data is in a correct formar
 * @param rawAdFiles RawAdFile[]
 */
export function sanitizeRecords(rawAdFiles: AdvertisementMetaFile[]) { 
    for (const file of rawAdFiles) {
        const gatheredUrls: string[] = [];
        if(file.data){   
            for (const advertisementGroup of file.data) {
                if(advertisementGroup.advertisements){
                    advertisementGroup.advertisements = advertisementGroup.advertisements.filter(ad => {
        
                        try{
                            const cleanUrl: string = cleanUpUrl(ad.adUrl);
                            if(!gatheredUrls.includes(cleanUrl) || cleanUrl.includes("cmp.seznam.cz")){ // AD GDPR solution
                                gatheredUrls.push(cleanUrl);
                                return true;
                            } else {
                                return false;
                            }
                        } catch (e){
                            console.warn(`Ignoring an Ad from ${file.name} due to ${(e as Error).message}`);
                            return false;
                        }
                    });
                }
                else {
                    throw new Error(`File ${file.name} does not contain any advertisements`);
                }
                
        }
        }
    }
}

export function cleanUpUrl(url:string | null): string {
    try {
        if(!url){
            throw new Error("Url was null");
        }
        const parsedUrl = new URL(url);
        return parsedUrl.host + parsedUrl.pathname;
    }
    catch (e) {
        throw new Error(`Couldn't parse: "${url}" as an URL`, {cause:e});
    }
}