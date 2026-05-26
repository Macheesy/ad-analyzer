/**********************************************
 * Author: Matěj Pěta
 * Brief: A collection of constants, that affect the behavior of the application, such as timers, targets and constraints
 *********************************************/

/**
 * The number of advertisements discovered may change depending on the device and these variables
 */

/**
 * Settings of the scroll used in the Network Discovery approaches
 */
export const DISTANCE_LIMIT = 15000; // Max scroll distance in pixels
export const SCROLL_TIMEOUT: number = 12000; // Default scroll timeout for endless pages (milliseconds)
export const DISTANCE_INCREMENT = 100; // Scroll distance increment in pixels
export const SCROLL_DELAY = 50; // Time to wait between scrolls in milliseconds

/**
 * Dom discovery Slot evaluation
 */
export const DOM_DISCOVERY_SEARCH_EXPIRY = 15000; // Time for the next slot to get loaded in milliseconds
export const DOM_DISCOVERY_EVALUATE_TIMEOUT_ALL = 50000; // Once all slots are rendered, this timeout begins to prevent stuck pages
export const AD_SLOT_RESOLVE_TIMEOUT = 40000; // Timeout for individual ad slots
export const IFRAME_MAX_LOAD_TIME = 8000; // Timeout duration for the iframe to render
export const IFRAME_EVALUATE_TIMEOUT = 5000; // Timeout for the evaluation of an iframe

/**
 * Network Disovery
 */

export const PREMIUM_AD_TIMEOUT = 15000; // Paramter specific for msn.com, this timeout is necessary as the advertisement sometimes will not load at all
export const REQUEST_BODY_TIMEOUT = 5000;


/**
 * Sites queried
 */

export const SupportedWebsites = [
    "https://www.novinky.cz/",
    "https://www.msn.com/",
    "https://www.cnn.com/",
];

export const NetworkDiscoverySites = [`novinky.cz`, `msn.com`];
export const DOMDiscoverySites = [`cnn.com`];

/**
 * URL Resolver timers
 */

export const PAGE_NAVIGATION_TIMEOUT = 5000; // Timer limiting the page navigation as it is rather fragile when dealing whith tracking url redirects
export const URL_CHANGE_TIMEOUT = 2000; // A timeout between individual checks for an url change

/**
 * Parameters used for debugging purposes 
 */

export const Debugging = false; // Whether to log requests and similar data 
export const GrabbingLocal = false; // Skips over discovery and starts evaluating page requests
export const DataFile = "aqyptseuztdaswau_pageRequestsAndAds_2026-05-03_06-53-r8k.json"; // Name of the file to evaluate located in the
                                                                                         //  ..\..\..\..\data\adscrape-debug\ directory