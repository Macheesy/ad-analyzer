import {Page, Response} from "playwright";
import {SCROLL_DELAY, DISTANCE_INCREMENT, DISTANCE_LIMIT, SCROLL_TIMEOUT} from "./configurableParameters";
import logUpdate from "log-update";
import { BasicConsoleVisualizer } from "../logging/BasicConsoleVisualizer";

// Appending a custom function to the window of DOM document
declare global {
  interface Window {
    reportProgress: (totalHeight: number, scrollHeight: number) => void;
  }
}

/**
 * Navigates to a web page and waits until DOM is loaded
 * @param {string} website Website to navigate to
 * @param {Page} page context of the current page
 */
export async function navigateToPage(website: string, page: Page): Promise<void> {
    try {
        if(!page){
            throw new Error("Could not refer to the page object while navigating to a page");
        }
        logUpdate(`Navigating to: ${website} ...`);
        const response: Response | null = await page.goto(website, {
            waitUntil: "domcontentloaded"
        });
        if (response && response.status() >= 400) {
            console.error("Failed to load page, status code: " + response.status());
        }
        else {
            logUpdate(`Navigating to: ${website}.... ✅`);
            logUpdate.done();
        }
    } catch (error) {
        throw new Error("Failed to navigate to page", { cause: error });
    }
}



/**
 * Scrolls through the page at a fixed interval, either until the bottom is reach or after a set timeout
 * @param {Page} page Reference to the page which to scroll on
 * @param {boolean} endless Whether this page generates endlessly in which case, it won't care about reaching the bottom, but only relies on the timeout
 * @param {function(number, number): void} progressCallback Function that gets called after every increment of the scroll used for logging
 * @param {BasicConsoleVisualizer} visualsHelper Helper for logging
 * @param {number} scrollTimeout Duration of the scroll timeout in case the website didn't reach an end
 */
export async function scroll(
    page: Page,
    endless: boolean,
    progressCallback?: (progress: number, fullHeight: number) => void, 
    visualsHelper?: BasicConsoleVisualizer,
    scrollTimeout: number = SCROLL_TIMEOUT,
    ): Promise<void> {

    if(!page) {
        throw new Error("Could not find a page to scroll");
    }

    if(progressCallback && visualsHelper && !visualsHelper.registeredOnPage){
        await page.exposeFunction('reportProgress', progressCallback);
        visualsHelper.registeredOnPage = true;
    }


        // Stringifies and passes code to the browser context (reason for the strange constants re-assignment)
        await page.evaluate(async ({ isEndless, distance_increment, distance_limit, scroll_delay, has_callback, timeoutMs }) => {
            const startTime = Date.now();

            // Define the promise, which will resolve at the point of scrolling to the bottom of the page
            await new Promise<void>(resolve => {
                let totalHeight = 0;
                const distance = distance_increment;

                // Repeats every scroll_delay ms
                const jump = setInterval(() => {
                    const elapsed = Date.now() - startTime;

                    const scrollHeight = document.body.scrollHeight;
                    window.scrollBy(0, distance);
                    totalHeight += distance;

                    
                    
                    if(!isEndless) {
                        if (totalHeight >= scrollHeight || totalHeight >= distance_limit) {
                            
                            clearInterval(jump);
                            resolve();
                        }
                    } else {
                        if (elapsed >= timeoutMs) {
                            clearInterval(jump);
                            resolve();
                            return;
                        }
                    }

                    if(isEndless) {
                        if(has_callback) {window.reportProgress(elapsed, timeoutMs);}
                    } else {
                        if(has_callback) {window.reportProgress(totalHeight, scrollHeight);}
                    }

                }, scroll_delay);
            });
        }, { 
            isEndless: endless,
            distance_increment: DISTANCE_INCREMENT,
            distance_limit: DISTANCE_LIMIT,
            scroll_delay: SCROLL_DELAY,
            has_callback: progressCallback && visualsHelper ? true : false,
            timeoutMs :scrollTimeout
         });
    
    logUpdate(`Scrolling finished ✅`);
    logUpdate.done();
}