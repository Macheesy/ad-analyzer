/**
 * Author: Matěj Pěta
 * Brief: Functions shared across all parsers
 */

import { AdParser, PageRequest } from "../libs/adscrapeTypes";
import { NovinkyParser } from "./novinky/NovinkyParser";
import { MSNParser } from "./msn/MSNParser";

/**
 * Function that filters http requests by the request URL, if content type is specified it also filters by content type.
 * @param {string} url URL of the website that the request is being sent to
 * @param {PageRequest[]} pageRequests An array of all requests sent out from the website
 * @param {string} contentType Optional parameter, which allows to filter by content type as well
 * @returns {PageRequest} An array of requests filtered by the provided parameters
 */
export function getRequestsByUrl(url: string, pageRequests: PageRequest[], contentType?: string): PageRequest[] {
    const filteredRequests = pageRequests.filter(request => {
        const urlMatch = request.requestUrl?.includes(url) ?? false;
        const contentMatch = !contentType || (request.responseContentType?.includes(contentType) ?? false);
        return urlMatch && contentMatch;
    });
    return filteredRequests;
}

/**
 * Function that allocates the new parser instances
 * @returns {AdParser[]} Promise with An array with reference to all parsers intialized 
 */
export function createParsers(): AdParser[] {
        return  [
            new NovinkyParser(),
            new MSNParser(),
        ];
}