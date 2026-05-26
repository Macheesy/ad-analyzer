/**
 * Author: Matěj Pěta
 * Brief: Interfaces, types and constants used throughout multiple applications
 */

export interface AdvertisementMetaFile {
    name: string | null;
    data: AdvertisementMetaGroup[] | null;
}

export interface LandingPageDataFile {
    name: string | null;
    data: LandingPageDataGroup[] | null;
}

export interface ScoreLDPWrapperFile {
    name: string | null;
    data: ClassifiedAd[] | null;
}

export interface AdscrapeRunMetadata {
    device: string,
    scan_day: string,
    scan_time: string,
    key: string,
}

export interface ScanTableData {
    id: number,
    device: string,
    scan_date: string,
    scan_time: string,
    current_stage: string,
}

/**
 *  Output of the adscrape application and input of the content scrape application
 * @param website Address of the website where the ad was found
 * @param advertisement Array of advertisements found on this website
 */
export interface AdvertisementMetaGroup {
    website: string;
    advertisements: AdvertisementMeta[];
}

/**
 * Individual advertisement of AdvertisementGroup
 * @param adUrl The address of a landing page of the advertisement
 * @param description Description parsed from the HTTP request
 */
export interface AdvertisementMeta {
    adUrl: string | null;
    description: string | null;
}

/**
 * Output of the contentscrape application and input of the classifier application
 * @param website Address of the website where this ad content originated from
 * @param pageData Array of landing page data
 */
export interface LandingPageDataGroup {
    website: string;
    pageData: LandingPageData[];
}

/**
 * @param title The title of the website
 * @param text sanitied innerHTML of the website
 * @param description the value of the meta element with name "description" or property "og:description"
 * @param picture a name of the picture saved into the data folder, of the viewport
 * @param link an address of this landing page
 */
export interface LandingPageData {
    title: string | null,
    text: string | null,
    description: string | null,
    picture: string | null, // Deprecated
    link: string | null,
}

export interface ClassifiedAd {
    score: number | null;
    website: string | null;
    ad: LandingPageData | null;
    category: string | null;
}

export const categories = [
    "Art",
    "Sports",
    "Live Events and Live Performances",
    "Automotive and Vehicles",
    "Business and Finance and Economy",
    "Education and Parenting and Careers",
    "Home and Furniture",
    "Garden and Farming",
    "Health and Fitness",
    "Food and Drink and Consumables",
    "Travel and Tourism",
    "Pets and Animals",
    "Fashion and Clothing",
    "Software and Electronics",
    "Politics and Government",
];

