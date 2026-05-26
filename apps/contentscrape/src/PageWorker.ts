/**********************************************
 * Author: Matěj Pěta
 * Brief: The PageWorker class, which is responsible for extracting data from the visited website
 *********************************************/

import { AdvertisementMeta, LandingPageData } from '@bakalarka/types';
import { BrowserContext, Page } from 'playwright';
import { logUpdateWrapped } from '@bakalarka/utils/logger';
import { cleanUpUrl } from './libs/contentscrapeUtils';
import { NodeHtmlMarkdown } from 'node-html-markdown';

export class PageWorker {
    page: Page | null = null;
    context: BrowserContext;
    pageTimeout: number;

    constructor(ctx: BrowserContext, timeout: number = 20000){
        this.context = ctx;
        this.pageTimeout = timeout;
    }

    

    public async parsePage(advertisementMeta: AdvertisementMeta): Promise<LandingPageData>{
        try {
            await this.createPage();

            return await Promise.race([
            this.fetchContent(advertisementMeta),
            new Promise<LandingPageData>((_, reject) => setTimeout(() => reject(new Error("Timeout: Page took too long")), this.pageTimeout))
            ]);

        } catch (e) {
            throw new Error(`Couldn't parse advertisement data`, {cause: e});
        } finally {
            await this.closePage();
        }
        
    }

    public async createPage(){
        if(this.page){
            throw new Error(`A page already exists`);
        }
        this.page = await this.context.newPage();
    }
    
    public async closePage() {
        if(this.page){
            await this.page.close();
        }
        this.page = null;
    }

    private async fetchContent(
        advertisementMeta: AdvertisementMeta
    ): Promise<LandingPageData> {
        if (!advertisementMeta.adUrl) {
            throw new Error(
                "Could not find ad url in the advertisement meta data",
            );
        }

        // Navigate
        try {
            if (!this.page) {
                throw new Error(
                    "Could not access page context while scraping data",
                );
            }
            logUpdateWrapped(
                `Content Scrape: Navigating to ${advertisementMeta.adUrl}`,
            );
            await this.page.goto(advertisementMeta.adUrl, {
                waitUntil: "domcontentloaded",
                timeout: 30000,
            });
        } catch (e) {
            logUpdateWrapped(`Failed to navigate to ${advertisementMeta.adUrl}`);
            logUpdateWrapped.done();
            throw new Error(`Failed to navigate`, {cause:e});
        }

        // Extract HTML
        const content: LandingPageData = {
            title: null,
            text: null,
            description: null,
            picture: null,
            link: null,
        };

        if (this.page.url().includes("cmp.seznam.cz")) {
            await this.page.getByRole("button", { name: /Souhlasím|Agree/ }).click();
            await this.page.waitForURL(
                (url) => !url.hostname.includes("cmp.seznam.cz"),
                { waitUntil: "domcontentloaded" },
            );
            advertisementMeta.adUrl = this.page.url();
        }

        // Remove the query attributes from the url //changed this from local lib to @bakalarka, test
        content.link = cleanUpUrl(advertisementMeta.adUrl);
        logUpdateWrapped(`Content Scrape: Navigated to ${content.link} ✅`);

        await this.page.evaluate(() => {
            window.stop();
        })

        logUpdateWrapped(`Content Scrape: Gathering content for ${content.link}....`);
        
        // A simple retry might fix some websites
        try {
            content.title = await this.page.title();
        } catch {
            await this.page.waitForTimeout(1000);
            content.title = await this.page.title();
        }

        if (!advertisementMeta.description) {
            content.description = await this.parseDescription();
        } else {
            content.description = advertisementMeta.description;
        }

        
        content.picture = "None";

        content.text = await this.parseBodyInnerHTML();
        logUpdateWrapped(`Content Scrape: Content for ${content.link} gathered ✅`);
        logUpdateWrapped.done();

        return content;
    }

    private async parseDescription(): Promise<string | null> {
        if (!this.page) {
            throw new Error(
                "Could not access the page while trying to parse description",
            );
        }
        return (
            (await this.page.evaluate(() => {
                let dsc = document
                    .querySelector('meta[name="description')
                    ?.getAttribute("content");
                if (!dsc) {
                    dsc = document
                        .querySelector('meta[property="og:description"]')
                        ?.getAttribute("content");
                }
                return dsc;
            })) || null
        );
    }

    private async parseBodyInnerHTML() {
        if (!this.page) {
            throw new Error(
                "Current page was not accessible when trying to parse the HTML body",
            );
        }

        const cleanHTMLBody = await this.page.evaluate(() => {
            
            const uselessElementNames = [
                "header",
                "footer",
                "nav",
                "style",
                "button",
                "form",
                "embed",
                "iframe",
            ];
            console.log(`Finding elements to remove`);
            const uselessElements = document.querySelectorAll(
                uselessElementNames.join(","),
            );
            console.log(`Removing each element...`);
            for (const element of uselessElements) {
                try {
                    element?.remove();
                } catch {
                    console.warn(`Element can't be removed?`);
                } // If it fails the element is no longer attached regardless
            }
            return document.body.innerHTML.substring(0, 2000);
        });

        if (!cleanHTMLBody) {
            return "parsing of this text timed out";
        }

        return NodeHtmlMarkdown.translate(cleanHTMLBody).substring(0, 2000);
    }
}