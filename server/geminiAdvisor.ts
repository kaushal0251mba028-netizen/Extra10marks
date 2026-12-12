import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { z } from 'zod';
import type { AIAdvisoryResult, DatasetProfile } from '../src/types/analytics.ts';

const AlgorithmSchema = z.object({
  name: z.string().min(1),
  family: z.string().min(1),
  rank: z.number().int().min(1),
  suitabilityScore: z.number().min(0).max(100),
  isBest: z.boolean(),
  whySuitable: z.string().min(1),
  targetVariable: z.string().nullable(),
  inputVariables: z.array(z.string()),
  evaluationMetrics: z.array(z.string()).min(1),
  advantages: z.array(z.string()).min(1),
  limitations: z.array(z.string()).min(1),
});

const ObjectiveSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum([
    'classification',
    'regression',
    'clustering',
    'forecasting',
    'anomaly_detection',
    'association_analysis',
    'exploratory_analysis',
  ]),
  businessQuestion: z.string().min(1),
  targetVariable: z.string().nullable(),
  inputVariables: z.array(z.string()),
  feasibilityNote: z.string().min(1),
  algorithms: z.array(AlgorithmSchema).min(2),
});

const PreprocessingSchema = z.object({
  stepOrder: z.number().int().min(1),
  category: z.enum([
    'missing_values',
    'encoding',
    'scaling',
    'outlier_treatment',
    'data_cleaning',
    'feature_engineering',
  ]),
  targetColumns: z.array(z.string()).min(1),
  method: z.string().min(1),
  rationale: z.string().min(1),
  priority: z.enum(['high', 'medium', 'low']),
});

const StatisticalTechniqueSchema = z.object({
  technique: z.string().min(1),
  category: z.string().min(1),
  applicableColumns: z.array(z.string()).min(1),
  purpose: z.string().min(1),
  assumptions: z.string().min(1),
  expectedInsight: z.string().min(1),
});

const BusinessApplicationSchema = z.object({
  domain: z.string().min(1),
  linkedObjective: z.string().min(1),
  businessProblem: z.string().min(1),
  expectedOutcomes: z.string().min(1),
  managementBenefits: z.string().min(1),
  practicalApplications: z.array(z.string()).min(1),
  limitations: z.array(z.string()).min(1),
});

const AIAdvisorySchema = z.object({
  executiveSummary: z.string().min(1),
  domainContext: z.string().min(1),
  advisoryDisclaimer: z.string().min(1),
  preprocessingRecommendations: z.array(PreprocessingSchema).min(2),
  analyticalObjectives: z.array(ObjectiveSchema).min(2),
  statisticalTechniques: z.array(StatisticalTechniqueSchema).min(3),
  businessApplications: z.array(BusinessApplicationSchema).min(2),
});

function buildCompactProfilePayload(profile: DatasetProfile) {
  return {
    datasetSummary: {
      filename: profile.metadata.filename,
      fileType: profile.metadata.fileType,
      sheetName: profile.metadata.sheetName ?? null,
      totalRows: profile.metadata.rowCount,
      totalColumns: profile.metadata.columnCount,
      profiledRows: profile.metadata.sampledRowCount,
      isSampledForProfiling: profile.metadata.isSampledForProfiling,
      duplicateRowCount: profile.duplicateRowCount,
      duplicateRowPct: profile.duplicateRowPct,
      totalMissingPct: profile.totalMissingPct,
      completenessScore: profile.completenessScore,
      constantColumnCount: profile.constantColumnCount,
    },
    columns: profile.columns.map((col) => ({
      name: col.name,
      inferredType: col.inferredType,
      nonNullCount: col.nonNullCount,
      missingCount: col.missingCount,
      missingPct: col.missingPct,
      uniqueCount: col.uniqueCount,
      uniquePct: col.uniquePct,
      isConstant: col.isConstant,
      isPotentialId: col.isPotentialId,
      topValues: col.topValues.slice(0, 5),
      numericSummary: col.numericStats
        ? {
            mean: col.numericStats.mean,
            median: col.numericStats.median,
            stdDev: col.numericStats.stdDev,
            min: col.numericStats.min,
            max: col.numericStats.max,
            q1: col.numericStats.q1,
            q3: col.numericStats.q3,
            skewness: col.numericStats.skewness,
            iqrOutlierCount: col.numericStats.iqrOutlierCount,
            iqrOutlierPct: col.numericStats.iqrOutlierPct,
          }
        : undefined,
      datetimeRange: col.datetimeRange,
      inconsistencyNotes: col.inconsistencyNotes,
      qualityIssues: col.qualityIssues,
    })),
    topCorrelations: profile.correlations.slice(0, 10),
    detectedQualityIssues: profile.qualityIssues.slice(0, 20).map((issue) => ({
      category: issue.category,
      severity: issue.severity,
      column: issue.column,
      title: issue.title,
      metric: issue.metric,
    })),
    representativeSampleRows: profile.representativeSampleRows,
  };
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    executiveSummary: {
      type: Type.STRING,
      description: 'Concise 2-4 sentence analytical overview grounded in the dataset statistics.',
    },
    domainContext: {
      type: Type.STRING,
      description: 'Detected business domain of the dataset (e.g., Retail Customer Retention, Supply Chain Logistics).',
    },
    advisoryDisclaimer: {
      type: Type.STRING,
      description: 'Explicit statement confirming that recommendations are architectural guidance and no ML models have been trained or benchmarked.',
    },
    preprocessingRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepOrder: { type: Type.INTEGER },
          category: {
            type: Type.STRING,
            description: 'One of: missing_values, encoding, scaling, outlier_treatment, data_cleaning, feature_engineering',
          },
          targetColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          method: { type: Type.STRING },
          rationale: { type: Type.STRING },
          priority: { type: Type.STRING, description: 'One of: high, medium, low' },
        },
        required: ['stepOrder', 'category', 'targetColumns', 'method', 'rationale', 'priority'],
      },
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description: 'One of: classification, regression, clustering, forecasting, anomaly_detection, association_analysis, exploratory_analysis',
          },
          businessQuestion: { type: Type.STRING },
          targetVariable: { type: Type.STRING, nullable: true },
          inputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
          feasibilityNote: { type: Type.STRING },
          algorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                family: { type: Type.STRING },
                rank: { type: Type.INTEGER },
                suitabilityScore: {
                  type: Type.INTEGER,
                  description:
                    'Integer suitability score on a 0 to 100 scale (e.g., 94, 87, 73). Never use a 0-1 decimal.',
                },
                isBest: { type: Type.BOOLEAN },
                whySuitable: { type: Type.STRING },
                targetVariable: { type: Type.STRING, nullable: true },
                inputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
                evaluationMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
                advantages: { type: Type.ARRAY, items: { type: Type.STRING } },
                limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'name',
                'family',
                'rank',
                'suitabilityScore',
                'isBest',
                'whySuitable',
                'targetVariable',
                'inputVariables',
                'evaluationMetrics',
                'advantages',
                'limitations',
              ],
            },
          },
        },
        required: [
          'id',
          'title',
          'category',
          'businessQuestion',
          'targetVariable',
          'inputVariables',
          'feasibilityNote',
          'algorithms',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          technique: { type: Type.STRING },
          category: { type: Type.STRING },
          applicableColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          purpose: { type: Type.STRING },
          assumptions: { type: Type.STRING },
          expectedInsight: { type: Type.STRING },
        },
        required: ['technique', 'category', 'applicableColumns', 'purpose', 'assumptions', 'expectedInsight'],
      },
    },
    businessApplications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          domain: { type: Type.STRING },
          linkedObjective: { type: Type.STRING },
          businessProblem: { type: Type.STRING },
          expectedOutcomes: { type: Type.STRING },
          managementBenefits: { type: Type.STRING },
          practicalApplications: { type: Type.ARRAY, items: { type: Type.STRING } },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'domain',
          'linkedObjective',
          'businessProblem',
          'expectedOutcomes',
          'managementBenefits',
          'practicalApplications',
          'limitations',
        ],
      },
    },
  },
  required: [
    'executiveSummary',
    'domainContext',
    'advisoryDisclaimer',
    'preprocessingRecommendations',
    'analyticalObjectives',
    'statisticalTechniques',
    'businessApplications',
  ],
};

function normalizeAndSortAdvisory(raw: AIAdvisoryResult): AIAdvisoryResult {
  const objectives = raw.analyticalObjectives.map((obj) => {
    const scaled = obj.algorithms.map((algo) => {
      const rawScore =
        algo.suitabilityScore > 0 && algo.suitabilityScore < 1
          ? algo.suitabilityScore * 100
          : algo.suitabilityScore;
      return {
        ...algo,
        suitabilityScore: Math.round(Math.max(0, Math.min(100, rawScore))),
      };
    });
    const sortedAlgos = [...scaled]
      .sort((a, b) => b.suitabilityScore - a.suitabilityScore)
      .map((algo, idx) => ({
        ...algo,
        rank: idx + 1,
        isBest: idx === 0,
      }));
    return {
      ...obj,
      algorithms: sortedAlgos,
    };
  });

  const preprocessing = [...raw.preprocessingRecommendations].sort((a, b) => a.stepOrder - b.stepOrder);

  return {
    ...raw,
    preprocessingRecommendations: preprocessing,
    analyticalObjectives: objectives,
  };
}

export class GeminiAdvisoryError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function generateAIAdvisory(profile: DatasetProfile): Promise<AIAdvisoryResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiAdvisoryError(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      400,
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const payload = buildCompactProfilePayload(profile);
  const validColumnNames = profile.columns.map((c) => c.name);

  const systemInstruction = `You are a Principal Data Scientist, Machine Learning Architect, and Enterprise Analytics Strategist.
Your task is to inspect an actual computed statistical dataset profile (all columns, types, distributions, quality issues, correlations, and representative sample rows) and return a deeply tailored, accurate analytical advisory JSON document.

STRICT RULES:
1. Reference ONLY exact column names from the uploaded dataset (${validColumnNames.join(', ')}). Never invent columns that do not exist.
2. Base every recommendation strictly on the calculated statistics provided (row count, cardinality, skewness, missingness, outliers, correlations, data types).
3. Do NOT use a generic fixed list of ML algorithms. Dynamically evaluate and rank 3 to 4 algorithms per analytical objective across relevant paradigms (classification, regression, clustering, dimensionality reduction, anomaly detection, time-series forecasting, association rule mining, NLP, etc.) based strictly on the dataset's structure and size.
4. For every algorithm, suitabilityScore MUST be an integer between 0 and 100 (for example: 93, 85, 72) representing how well-suited the algorithm is to this specific dataset.
5. Provide 3 to 5 distinct analytical objectives suitable for this specific dataset (e.g. classification, regression, clustering, forecasting, anomaly detection, association analysis, exploratory analysis — only choose categories actually supported by the columns!).
6. Provide 5 to 7 tailored statistical techniques (e.g. Pearson/Spearman correlation, Chi-square test of independence, Welch's t-test, One-way ANOVA, Multiple Linear/Logistic Regression, PCA, Mann-Kendall trend test, etc.) mapped to actual columns.
7. Provide 3 to 5 concrete business applications covering relevant domains (such as Marketing, Finance, Supply Chain, Logistics, Inventory, Operations, Customer Retention, Risk Management) with practical applications and realistic limitations.
8. NEVER claim that any machine learning model has been trained, tested, validated, or benchmarked on this dataset. The advisoryDisclaimer must clearly state that recommendations are analytical blueprints and no models have been trained.`;

  const prompt = `Analyze the following dataset profile and generate the complete structured JSON advisory:

${JSON.stringify(payload, null, 2)}`;

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      const parsedJson = JSON.parse(rawText);
      const validated = AIAdvisorySchema.parse(parsedJson);
      return normalizeAndSortAdvisory(validated);
    } catch (err: unknown) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);

      // Do not retry auth/key/quota errors
      if (
        errMsg.includes('API_KEY_INVALID') ||
        errMsg.includes('PERMISSION_DENIED') ||
        errMsg.includes('403') ||
        errMsg.includes('401')
      ) {
        throw new GeminiAdvisoryError(
          'Gemini API authentication failed. Please verify your GEMINI_API_KEY in Settings > Secrets.',
          403,
        );
      }
      if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        throw new GeminiAdvisoryError(
          'Gemini API quota exceeded (429). Please wait a moment or check your billing quota in Settings > Secrets.',
          429,
        );
      }

      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }
  }

  const message =
    lastError instanceof z.ZodError
      ? `AI response validation failed: ${lastError.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 3).join('; ')}`
      : lastError instanceof Error
        ? lastError.message
        : 'Failed to generate AI analytical recommendations.';

  throw new GeminiAdvisoryError(message, 502);
}
