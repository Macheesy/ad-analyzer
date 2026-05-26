/**********************************************
 * Author: Matěj Pěta
 * Brief: Read and Write of the database used to store outputs of modules
 *********************************************/

import Database from 'better-sqlite3';
import { getPaths } from '@bakalarka/utils';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { AdscrapeRunMetadata, AdvertisementMetaGroup, advertisementMetaGroupSchema, LandingPageDataGroup, landingPageDataGroupSchema, ScanTableData, scoredLDPWrapperSchema, ClassifiedAd } from '@bakalarka/types';
import z from 'zod';

const DBFILE = 'data-exp2.db'; // File stored in /data/ , if it doesn't exist it gets created

const schema = readFileSync(path.join(getPaths().BASE_DATA,'schema.sql'),'utf-8');
const db = new Database(path.join(getPaths().BASE_DATA,DBFILE));
db.exec(schema);

/**
 * Function that writes adscrape records into the database
 * @param {AdscrapeRunMetadata} runMetadata An object containing the metadata of the scan, such as the device, date and an unique scan identifier
 * @param {AdvertisementMetaGroup[]} runData Array of advertisements and their origin
 */
export function writeAdscrape(runMetadata: AdscrapeRunMetadata, runData: AdvertisementMetaGroup[]) {
    try{
        const insertScanCmd = db.prepare(`
        INSERT INTO scans (device, scan_date, scan_time, simple_key, current_stage) 
        VALUES (:device, :scan_date, :scan_time, :simple_key, :current_stage)`
    );

    const result = insertScanCmd.run({
        device: runMetadata.device,
        scan_date: runMetadata.scan_day,
        scan_time: runMetadata.scan_time.replace('-', ':') + ':00',
        simple_key: runMetadata.key,
        current_stage: 'ad-scraped'
    });

    const scanId = result.lastInsertRowid;

    const insertAdscrapeCmd = db.prepare(`
        INSERT INTO adscrape_results (scan_id, json_data) VALUES (:scan_id, :json_data)
    `);

    let adCount = 0;
    runData.forEach(dataGroup => adCount += dataGroup.advertisements.length); 

    insertAdscrapeCmd.run({
        scan_id: scanId,
        json_data: JSON.stringify(runData)
    });

    console.log(`DB: Record for scan ${scanId} with ${adCount} advertisements written into the database`);
    } catch (e) {
        throw new Error(`Could not write Adscrape data do the database`, {cause: e});
    }
    
}


/**
 * Function that writes contentscrape records into the database
 * @param {number} scanId Id belonging to the related scan
 * @param {LandingPageDataGroup[]} contentData Data found from the content scrape, such as the site title, description and innerText
 */
export function writeContentscrape(scanId: number, contentData: LandingPageDataGroup[]) {
    try{
    
    // Confirm that this scan exists, and check its state
    const scan = db.prepare('SELECT current_stage from scans WHERE id = :scan_id').get({scan_id: scanId}) as 
    {current_stage: string} | undefined;

    if(!scan) {
        throw new Error(`Scan with the ID ${scanId} could not be retrieved`);
    }
    

    // Insert the contentscrape data
    const insertContentscrapeCmd = db.prepare(`
        INSERT OR REPLACE INTO contentscrape_results (scan_id, json_data) VALUES (:scan_id, :json_data)
    `);

    insertContentscrapeCmd.run({
        scan_id: scanId,
        json_data: JSON.stringify(contentData)
    });

    // If the state was ad-scraped update it to content-scraped
    if(scan.current_stage && scan.current_stage == 'ad-scraped'){
        db.prepare('UPDATE scans SET current_stage = :new_stage WHERE id = :scan_id')
        .run({new_stage: 'content-scraped',scan_id: scanId});
        console.log(`DB: Content data added, stage updated for scan ${scanId}`);
    }else {
        console.log(`DB: Content data updated for scan ${scanId}`);
    }

    } catch (e) {
        throw new Error(`Could not write Adscrape data do the database`, {cause: e});
    }
    
}

/**
 * Function that reads an adscrape record from the database
 * @param {number} scanId An ID of the scan to read
 * @returns {AdvertisementMetaGroup[]} Array of advertisements and their origin
 */
export function readAdscrape(scanId: number): AdvertisementMetaGroup[] {
    try{
        const selectScanCmd = db.prepare(`
        SELECT json_data FROM adscrape_results WHERE scan_id = :scan_id     
        `)

        const result = selectScanCmd.get({scan_id: scanId}) as {id: number, json_data: string};

        if(!result || !result.json_data){
            throw new Error(`Scan with the number ${scanId} could not be fetched`);
        }
        const rawData: unknown = JSON.parse(result.json_data);
        if(!rawData){
            throw new Error(`Could not parse the returned json correctly`);
        }

        const validatedData = z.array(advertisementMetaGroupSchema).parse(rawData);

        return validatedData;
    } catch (e) {
        throw new Error(`Could not read Adscrape data from the database`, {cause: e});
    }


}


/**
 * Function that writes the output of advertisement classifications in the database
 * @param {number} scanId An ID beloning to the relevant scan
 * @param {ClassifiedAd[]} ldpData Structure containing the category, confidence score and information about the advertisement
 */
export function writeClassification(scanId: number, ldpData: ClassifiedAd[]) {
    
    try{
    // Confirm that this scan exists, and check its state
    const scan = db.prepare('SELECT current_stage from scans WHERE id = :scan_id').get({scan_id: scanId}) as 
    {current_stage: string} | undefined;

    if(!scan) {
        throw new Error(`Scan with the ID ${scanId} could not be retrieved`);
    }
    

    // Insert the contentscrape data
    const insertClassificationCmd = db.prepare(`
        INSERT OR REPLACE INTO classification_results (scan_id, json_data) VALUES (:scan_id, :json_data)
    `);

    insertClassificationCmd.run({
        scan_id: scanId,
        json_data: JSON.stringify(ldpData)
    });

    // If the state was content-scraped update it to classified
    if(scan.current_stage && scan.current_stage == 'content-scraped'){
        db.prepare('UPDATE scans SET current_stage = :new_stage WHERE id = :scan_id')
        .run({new_stage: 'classified',scan_id: scanId});
        console.log(`DB: Classification data added, stage updated for scan ${scanId}`);
    }else {
        console.log(`DB: Classification data updated for scan ${scanId}`);
    }

    } catch (e) {
        throw new Error(`Could not write Adscrape data do the database`, {cause: e});
    }
    
}

/**
 * Function that reads a classification record from the database
 * @param {number} scanId An ID beloning to the relevant scan
 * @returns {ClassifiedAd[]} Structure containing the category, confidence score and information about the advertisement
 */
export function readClassification(scanId: number): ClassifiedAd[] {
    try{
        const selectClassificationCmd = db.prepare(`
        SELECT json_data FROM classification_results WHERE scan_id = :scan_id     
        `)

        const result = selectClassificationCmd.get({scan_id: scanId}) as {id: number, json_data: string};

        if(!result || !result.json_data){
            return [];
        }
        const rawData: unknown = JSON.parse(result.json_data);
        if(!rawData){
            return [];
        }

        const validatedData = z.array(scoredLDPWrapperSchema).parse(rawData);

        return validatedData;
    } catch (e) {
        throw new Error(`Could not read classification data from the database`, {cause: e});
    }
}

/**
 * Function that returns all scans
 * @returns {ScanTableData[]} ScanTableData[]
 */
export function readScans(): ScanTableData[] {
    const scans = db.prepare(`
        SELECT * FROM scans;
        `).all() as ScanTableData[];
    return scans;
}

/**
 * Function that reads a contentscrape record indexed by a scanId
 * @param {number} scanId An ID beloning to the relevant scan
 * @returns {LandingPageDataGroup[]} Data found from the content scrape, such as the site title, description and innerText
 */
export function readContentscrape(scanId: number): LandingPageDataGroup[] {
    try{
        const selectContentCmd = db.prepare(`
        SELECT json_data FROM contentscrape_results WHERE scan_id = :scan_id     
        `)

        const result = selectContentCmd.get({scan_id: scanId}) as {id: number, json_data: string};

        if(!result || !result.json_data){
            return [];
        }
        const rawData: unknown = JSON.parse(result.json_data);
        if(!rawData){
            return [];
        }

        const validatedData = z.array(landingPageDataGroupSchema).parse(rawData);

        return validatedData;
    } catch (e) {
        throw new Error(`Could not read Content-scrape data from the database`, {cause: e});
    }
}



