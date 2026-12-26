export type TabId =
  | 'home'
  | 'predict'
  | 'insights'
  | 'what-if'
  | 'history'
  | 'data-explorer'
  | 'model-info'
  | 'about';

export interface ScreeningInput {
  Pregnancies: number;
  Glucose: number;
  BloodPressure: number;
  BMI: number;
  DiabetesPedigreeFunction: number;
  Age: number;
}

export interface ScreeningFormValues {
  Pregnancies: string;
  Glucose: string;
  BloodPressure: string;
  BMI: string;
  DiabetesPedigreeFunction: string;
  Age: string;
}

export interface PredictionResult {
  probability: number;
  prediction: string;
  threshold: number;
  note: string;
  inputs: ScreeningInput;
  receivedAt: string;
}

export interface HistoryEntry extends PredictionResult {
  id: string;
  source: 'predict' | 'what-if';
}

export interface McpStatus {
  connected: boolean;
  toolName: string;
  toolDescription?: string;
  inputSchema?: Record<string, unknown>;
  authConfigured?: boolean;
  urlSource?: 'env' | 'default';
  host?: string;
  checkedAt: string;
  error?: string;
}

export interface DatasetRow {
  Pregnancies: number;
  Glucose: number | null;
  BloodPressure: number | null;
  SkinThickness: number | null;
  Insulin: number | null;
  BMI: number | null;
  DiabetesPedigreeFunction: number;
  Age: number;
  Outcome: 0 | 1;
}

export interface FeatureStats {
  overallMean: number;
  outcome0Mean: number;
  outcome1Mean: number;
  min: number;
  max: number;
  validCount: number;
  missingCount: number;
}

export interface DatasetPayload {
  records: DatasetRow[];
  totalCount: number;
  outcomeCounts: { negative: number; positive: number };
  stats: Record<string, FeatureStats>;
  correlations: Record<string, Record<string, number | null>>;
}

export const FIELD_SPECS: Array<{
  key: keyof ScreeningInput;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  integer?: boolean;
  help: string;
  placeholder: string;
}> = [
  {
    key: 'Pregnancies',
    label: 'Pregnancies',
    unit: 'count',
    min: 0,
    max: 20,
    step: 1,
    integer: true,
    help: 'Total times pregnant (enter 0 for males or if never pregnant).',
    placeholder: 'e.g. 2',
  },
  {
    key: 'Glucose',
    label: 'Glucose',
    unit: 'mg/dL',
    min: 40,
    max: 400,
    step: 1,
    help: 'Blood sugar level from a 2-hour oral glucose tolerance test.',
    placeholder: 'e.g. 120',
  },
  {
    key: 'BloodPressure',
    label: 'BloodPressure',
    unit: 'mm Hg',
    min: 30,
    max: 200,
    step: 1,
    help: 'Diastolic blood pressure — the lower number on a reading.',
    placeholder: 'e.g. 72',
  },
  {
    key: 'BMI',
    label: 'BMI',
    unit: 'kg/m²',
    min: 10,
    max: 80,
    step: 0.1,
    help: 'Body Mass Index. Use the calculator below if you only know height and weight.',
    placeholder: 'e.g. 27.5',
  },
  {
    key: 'DiabetesPedigreeFunction',
    label: 'DiabetesPedigreeFunction',
    unit: 'score',
    min: 0,
    max: 3,
    step: 0.001,
    help: 'Family history risk score. Keep 0.37 if your family history is unknown.',
    placeholder: '0.37',
  },
  {
    key: 'Age',
    label: 'Age',
    unit: 'years',
    min: 21,
    max: 100,
    step: 1,
    integer: true,
    help: 'Current age in whole years (model is trained on ages 21 and older).',
    placeholder: 'e.g. 34',
  },
];

export const DEFAULT_FORM_VALUES: ScreeningFormValues = {
  Pregnancies: '0',
  Glucose: '',
  BloodPressure: '',
  BMI: '',
  DiabetesPedigreeFunction: '0.37',
  Age: '',
};

export const SAMPLE_SCREENING_VALUES: ScreeningFormValues = {
  Pregnancies: '3',
  Glucose: '148',
  BloodPressure: '76',
  BMI: '33.6',
  DiabetesPedigreeFunction: '0.627',
  Age: '46',
};

export const SAFETY_DISCLAIMER =
  'Educational screening demo, not a medical diagnosis.';
export const COHORT_WARNING =
  'This model was trained only on women of Pima heritage aged 21+, so its predictions may be unreliable for other populations, males, or anyone under 21.';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  isError?: boolean;
}

export interface ChatStatus {
  configured: boolean;
  host?: string;
  authConfigured?: boolean;
  error?: string;
  checkedAt: string;
}
