/**********************************************
 * Author: Matěj Pěta
 * Brief: Functions that adjust data for proper evaluation
 *********************************************/

import { LandingPageDataGroup, LandingPageData, ClassifiedAd} from "@bakalarka/types";

/**
 * Converts landing page data into wrappers containing the score and category
 * @param {LandingPageDataGroup[]} landingPageDataGroups Data found from the content scrape, such as the site title, description and innerText
 * @returns {ClassifiedAd[]} Default templates for scored advertistisements
 */
export function transformLPDGs(landingPageDataGroups : LandingPageDataGroup[]): ClassifiedAd[] {
    return landingPageDataGroups.flatMap(ldpg => 
        ldpg.pageData.map(ldp => ({
            website: ldpg.website,
            score: 0,
            category: null,
            ad: ldp
        }))
    );
}

/**
 * Function that creates a string that gets fed into the AI model, ideall jusy uses the title and the description
 * falls back to the data text if necessary
 * @param {LandingPageData} adData Data of the landing page
 * @returns {string} description of the advertisement
 */
export function resolveContent(adData: LandingPageData): string {
    const contentString: string = [adData.title,adData.description].filter(Boolean).join(" ") ?? adData.text;
    if(contentString.length > 1000){
        throw new Error("Content string is too large");
    }
    return contentString;
}
