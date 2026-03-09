import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function extractFDAData(type: "drugs" | "patents" | "warnings", rawData: string) {
  let prompt = "";
  let schema: any = {};

  if (type === "drugs") {
    prompt = `Extract the list of FDA approved drugs from the following raw text. Translate the drug names or descriptions to Chinese if possible, but keep the original English names as well. Extract the approval date (YYYY-MM-DD). Also extract the company name, active ingredients, and efficacy/indication if available.
    Return a JSON array of objects with 'nameEn', 'nameZh', 'companyEn', 'companyZh', 'activeIngredientEn', 'activeIngredientZh', 'indicationEn', 'indicationZh', 'approvalDate', and 'url'. Sort the array by 'approvalDate' in descending order (newest first).
    Raw Text:
    ${rawData}`;
    schema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          nameEn: { type: Type.STRING, description: "English name of the drug" },
          nameZh: { type: Type.STRING, description: "Chinese translation of the drug name" },
          companyEn: { type: Type.STRING, description: "Company name in English" },
          companyZh: { type: Type.STRING, description: "Company name in Chinese" },
          activeIngredientEn: { type: Type.STRING, description: "Active ingredient(s) in English" },
          activeIngredientZh: { type: Type.STRING, description: "Active ingredient(s) in Chinese" },
          indicationEn: { type: Type.STRING, description: "Efficacy or indication in English" },
          indicationZh: { type: Type.STRING, description: "Efficacy or indication in Chinese" },
          approvalDate: { type: Type.STRING, description: "Approval date in YYYY-MM-DD format" },
          url: { type: Type.STRING, description: "URL to the drug details" }
        },
        required: ["nameEn", "nameZh", "companyEn", "companyZh", "activeIngredientEn", "activeIngredientZh", "indicationEn", "indicationZh", "approvalDate", "url"]
      }
    };
  } else if (type === "patents") {
    prompt = `Extract the newly added patents from the following raw text. Analyze the patent type (e.g., substance, product, method of use) and expiration date. Also extract the date the patent was added/submitted (YYYY-MM-DD), the patent name, and the assignee/inventor/company. Translate to Chinese.
    Return a JSON array of objects with 'patentNumber', 'patentNameEn', 'patentNameZh', 'assigneeEn', 'assigneeZh', 'typeEn', 'typeZh', 'addedDate', 'expirationDate', and 'url'. Sort the array by 'addedDate' in descending order (newest first).
    Raw Text:
    ${rawData}`;
    schema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          patentNumber: { type: Type.STRING },
          patentNameEn: { type: Type.STRING, description: "Patent name in English" },
          patentNameZh: { type: Type.STRING, description: "Patent name in Chinese" },
          assigneeEn: { type: Type.STRING, description: "Assignee/Inventor/Company in English" },
          assigneeZh: { type: Type.STRING, description: "Assignee/Inventor/Company in Chinese" },
          typeEn: { type: Type.STRING, description: "Patent type in English" },
          typeZh: { type: Type.STRING, description: "Patent type in Chinese" },
          addedDate: { type: Type.STRING, description: "Date the patent was added/submitted in YYYY-MM-DD format" },
          expirationDate: { type: Type.STRING, description: "Expiration date if available, otherwise 'N/A'" },
          url: { type: Type.STRING, description: "URL to the patent details" }
        },
        required: ["patentNumber", "patentNameEn", "patentNameZh", "assigneeEn", "assigneeZh", "typeEn", "typeZh", "addedDate", "expirationDate", "url"]
      }
    };
  } else if (type === "warnings") {
    prompt = `Extract the warned companies from the following raw text. Include company name, date of warning (YYYY-MM-DD), and warning type. Translate to Chinese.
    Return a JSON array of objects with 'companyNameEn', 'companyNameZh', 'warningDate', 'warningTypeEn', 'warningTypeZh', and 'url'. Sort the array by 'warningDate' in descending order (newest first).
    Raw Text:
    ${rawData}`;
    schema = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          companyNameEn: { type: Type.STRING },
          companyNameZh: { type: Type.STRING },
          warningDate: { type: Type.STRING, description: "Date of the warning letter in YYYY-MM-DD format" },
          warningTypeEn: { type: Type.STRING },
          warningTypeZh: { type: Type.STRING },
          url: { type: Type.STRING }
        },
        required: ["companyNameEn", "companyNameZh", "warningDate", "warningTypeEn", "warningTypeZh", "url"]
      }
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
      },
    });
    
    const text = response.text;
    if (text) {
      return JSON.parse(text);
    }
    return [];
  } catch (error) {
    console.error("Error extracting data with Gemini:", error);
    return [];
  }
}
