/**********************************************
 * Author: Matěj Pěta
 * Brief: Definition of the classifiers 
 *********************************************/

import { ClassifiedAd, categories } from '@bakalarka/types';
import { pipeline, ZeroShotClassificationOutput, ZeroShotClassificationPipeline } from '@huggingface/transformers';
import OpenAI from 'openai';
import { resolveContent } from './dataPrep';
import { zodTextFormat } from 'openai/helpers/zod.mjs';
import { z } from "zod";


const categoryResponse = z.object({
    category: z.enum(categories),
    confidence: z.number().min(0).max(10)
});

export class ZeroShotClassifier {
    classifier: ZeroShotClassificationPipeline | null = null;

    public async init() {

        this.classifier = await pipeline(
            'zero-shot-classification', 
            'Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7',
            { dtype: 'fp32' }
        ) as unknown as ZeroShotClassificationPipeline;
    }

    public async classifyMultiple(preScoredLPDWrappers: ClassifiedAd[]): Promise<ClassifiedAd[]> {
        if(!this.classifier){
            throw new Error("Classifier was not initialized correctly");
        }

        for (const preScoredLDPWrapper of preScoredLPDWrappers) {
            if(preScoredLDPWrapper.ad){
                const res = await this.classifier(resolveContent(preScoredLDPWrapper.ad), categories) as ZeroShotClassificationOutput;
                preScoredLDPWrapper.category = res.labels[0] ?? null;
                preScoredLDPWrapper.score = res.scores[0] ?? null;
            }
        }
       return preScoredLPDWrappers;
    }
}

export class GptClassifier {
    model: OpenAI | null = null;

    public init() {
        this.model = new OpenAI();
    }

    public async reclassifyWrappers(ZSScoredLDPWrappers: ClassifiedAd[]): Promise<void> {
        for(const ZSScoredLDPWrapper of ZSScoredLDPWrappers) {
            if(ZSScoredLDPWrapper.score != null && ZSScoredLDPWrapper.score < 0.8){
                await this.classify(ZSScoredLDPWrapper);
            }
        }
    }

    private async classify(ZSScoredLDPWrapper: ClassifiedAd): Promise<void> {
        if(!this.model){
            throw new Error("Classifier was not initalized properly");
        }
        if(!ZSScoredLDPWrapper.ad){
            throw new Error("LPD Does not contain an advertisements");
        }

        const prompt = await this.model.responses.create({
            model: "gpt-4.1-mini",
            max_output_tokens: 50,
            text: {
                format: zodTextFormat(categoryResponse, "category")
            },
            temperature: 0.3,
            input: [
                {
                    role: "system",
                    content: `You are an advertisement website classification tool

                    Rules: 
                    Choose one of the categories based on the purpose of the advertisement.
                    Add a confidence metric as to how confident you are that you've identified this advertisements correctly.
                    Confidence may be 0 (least confident) to 10 (most confident).
                    Do not explain reasoning.
                    Output must follow the schema.`
                },
                {
                    role: "user",
                    content: `Title: ${ZSScoredLDPWrapper.ad.title} 
                              Description: ${ZSScoredLDPWrapper.ad.description} 
                              URL: ${ZSScoredLDPWrapper.ad.link} `,
                }
            ]

        })

        const parsedPrompt = categoryResponse.parse(JSON.parse(prompt.output_text));
        ZSScoredLDPWrapper.category = parsedPrompt.category;
        ZSScoredLDPWrapper.score = parsedPrompt.confidence;
    }
}