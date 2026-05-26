import { type classifiedAd } from "../../libs/web-interfaceTypes";
import { dbState } from "../processing/main";

export function getAllClassifiedAds(): classifiedAd[] {
    if (!dbState) return [];


    const dataWithClassifiedAds = Object.entries(dbState.data)
        .filter(([, data]) => data.classify.length != 0);
    const classifiedAds = dataWithClassifiedAds.map(([scanId, data]) => {
        const ads = data.classify.flat();

        return ads
            .filter(ad => ad.category)
            .map(ad => {
                return { device: getDeviceOfScan(Number(scanId)), date: getDateOfScan(Number(scanId)), category: ad.category as string }
            })
    }).flat();
    return classifiedAds;
}

function getDeviceOfScan(scanId: number): string {
    if (!dbState) return '';
    return dbState.scans.find(scan => scan.id == scanId)?.device ?? '';
}

function getDateOfScan(scanId: number): Date {
    if (!dbState) return new Date();
    return new Date(dbState.scans.find(scan => scan.id == scanId)?.scan_date ?? '');
}