/**********************************************
 * Author: Matěj Pěta
 * Brief: The classifier module takes input of the content-scrape application and uses a combination of AI models to categorize the
 * ingested data
 *********************************************/

import { transformLPDGs } from "./dataPrep.js";
import { GptClassifier, ZeroShotClassifier } from "./classifiers.js";
import { LandingPageDataGroup, ClassifiedAd } from "@bakalarka/types";
import { readContentscrape, writeClassification } from "@database/main";
import { logUpdateWrapped, setVerbose } from "@bakalarka/utils/logger";

/**
 * Function that queries two AI models to classify the landing page data, based on a set threshold, it may combine both models for
 * a more accurate classification
 * @param {ZeroShotClassifier} zsClassifier An instance of a GPT model
 * @param {GptClassifier} gptClassifier An instance of a ZeroShot model
 * @param {LandingPageDataGroup[]} landingPageDataGroups Advertisement data to classify
 * @returns {Promise<ClassifiedAd[]>} A promise of the classified advertisement data
 */
async function classifyFile(
    zsClassifier: ZeroShotClassifier,
    gptClassifier: GptClassifier,
    landingPageDataGroups: LandingPageDataGroup[],
): Promise<ClassifiedAd[]> {
    let scoreLDPWrappers: ClassifiedAd[] = transformLPDGs(
        landingPageDataGroups,
    );

    if (zsClassifier.classifier) {
        logUpdateWrapped(
            "Classification: Classifying by the ZeroShot local model....",
        );
        scoreLDPWrappers =
            await zsClassifier.classifyMultiple(scoreLDPWrappers);
        logUpdateWrapped(
            "Classification: Classifying by the ZeroShot local model.... ✅",
        );
        logUpdateWrapped.done();
    }

    if (gptClassifier.model) {
        const numOfLowQualityClassifications = scoreLDPWrappers.filter(
            (ldpwrapper) => ldpwrapper.score !== null && ldpwrapper.score < 0.8,
        ).length;
        logUpdateWrapped(
            `Classification: Classifying ${numOfLowQualityClassifications} advertisements by GPT 4.1 mini cloud model....`,
        );
        await gptClassifier.reclassifyWrappers(scoreLDPWrappers);
        logUpdateWrapped(
            `Classification: Classifying ${numOfLowQualityClassifications} advertisements by GPT 4.1 mini cloud model.... ✅`,
        );
        logUpdateWrapped.done();
    }

    return scoreLDPWrappers;
}

/**
 * Entry point function for the classification app, which turns landing page data into categorized advertisements
 * @param {number} scanId An ID of the scan which to categorize, expects contentscrape data to be present
 * @param {string} classifier A string deciding which of the models to use, 'zs' (local zeroshot) by default
 * @param {boolean} verbose Printing of status information, true by default
 * @returns {Promise<ClassifiedAd[]>} A promise of the classified advertisement data
 */
export async function runClassification(
    scanId: number,
    classifier: string = "zs",
    verbose: boolean = true,
): Promise<ClassifiedAd[]> {
    setVerbose(verbose);
    const landingPageDataGroups = readContentscrape(scanId);

    // init
    const zsClassifier = new ZeroShotClassifier();

    if (classifier == "both" || classifier == "zs") {
        logUpdateWrapped(
            "Classification: Initializing the ZeroShot classifier....",
        );
        await zsClassifier.init();
        logUpdateWrapped(
            "Classification: Initializing the ZeroShot classifier.... ✅",
        );
        logUpdateWrapped.done();
    }

    const gptClassifier = new GptClassifier();
    if (classifier == "both" || classifier == "gpt") {
        gptClassifier.init();
    }

    return await classifyFile(
        zsClassifier,
        gptClassifier,
        landingPageDataGroups,
    );
}

/**
 * Function that allows the app to run directly from the terminal, mostly for debugging purposes
 */
async function directRun() {
    if (process.argv[1] === __filename) {
        const showHelp = () => {
            console.log(`
Usage: npm start -w classification <scanID> [classifier] [verbose]

Arguments (Strict Order):
  1. scanID      (Number)  The ID to process.
  2. classifier  (String)  'zs' (default), 'gpt', or 'both'.
  3. verbose     (String)  'true' (default) or 'false'.
            `);
            process.exit(0);
        };

        if (process.argv.includes("h") || process.argv.includes("help")) {
            showHelp();
        }

        if (!process.argv[2]) {
            console.error("Error: scanId is required as the first argument.");
            showHelp();
        }

        const scanId = Number(process.argv[2]);
        if (isNaN(scanId)) {
            console.error("Error: scanId must be a valid number.");
            showHelp();
        }

        const classifier = process.argv[3] ?? "zs";
        const validClassifiers = ["zs", "gpt", "both"];

        if (process.argv[3] && !validClassifiers.includes(classifier)) {
            console.error(`Error: Invalid classifier '${classifier}'.`);
            showHelp();
        }

        const verbose = process.argv[4] !== "false";
        try {
            const scoredAdvertisements = await runClassification(
                scanId,
                classifier,
                verbose,
            );
            writeClassification(scanId, scoredAdvertisements);
        } catch (err) {
            console.error("Classification failed:", err);
            process.exit(1);
        }
    }
}

void directRun();
