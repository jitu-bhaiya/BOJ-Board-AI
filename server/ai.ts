/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from '@google/genai';
import { AIResult, BoardElement } from '../src/types/index.js';

function getAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

/**
 * Generate Sticky Notes Brainstorming clusters based on user prompt
 */
export async function generateBrainstorm(prompt: string, context?: string): Promise<AIResult> {
  const systemInstruction = `You are an expert design thinking facilitator and agile whiteboard strategist.
Your task is to generate organized sticky notes for a whiteboard brainstorming session based on the user prompt.
Produce 6-12 concise, actionable sticky notes. Group them logically with distinct colors.
Available colors:
- #fef9c3 (Yellow - Ideas/Features)
- #dbeafe (Blue - Architecture/Tech)
- #dcfce7 (Green - Goals/User Value)
- #fbcfe8 (Pink - UX/Design)
- #fed7aa (Orange - Risks/Challenges)`;

  try {
    const ai = getAIClient();
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Prompt: ${prompt}\nContext: ${context || 'Whiteboard Brainstorming'}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            stickyNotes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING, description: 'Text content of the sticky note' },
                  color: { type: Type.STRING, description: 'Hex background color' },
                  category: { type: Type.STRING, description: 'Category or cluster title' }
                },
                required: ['text', 'color', 'category']
              }
            }
          },
          required: ['stickyNotes']
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as AIResult;
    }
  } catch (error) {
    console.error('Gemini Brainstorm Error:', error);
  }

  // Fallback if AI call fails or key missing
  return {
    stickyNotes: [
      { text: `Feature: ${prompt} Core Workflow`, color: '#fef9c3', category: 'Core Features' },
      { text: 'User Onboarding & Interactive Tour', color: '#fbcfe8', category: 'UX' },
      { text: 'Real-Time WebSocket Sync Engine', color: '#dbeafe', category: 'Backend' },
      { text: 'Automated Export (SVG / PNG)', color: '#dcfce7', category: 'Value' },
      { text: 'Rate Limiting & Security Hardening', color: '#fed7aa', category: 'Risks' }
    ]
  };
}

/**
 * Generate Flowchart nodes & edges layout from text prompt
 */
export async function generateFlowchart(prompt: string): Promise<AIResult> {
  const systemInstruction = `You are a system architect and diagram expert.
Generate a structured flowchart with nodes and directional edges based on the process prompt.
Calculate standard diagram positions (x, y coordinates in a grid layout with 200px column spacing, 140px row spacing).
Node types can be: 'start', 'process', 'decision', 'end'.`;

  try {
    const ai = getAIClient();
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Flowchart prompt: ${prompt}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  x: { type: Type.NUMBER },
                  y: { type: Type.NUMBER },
                  type: { type: Type.STRING }
                },
                required: ['id', 'label', 'x', 'y', 'type']
              }
            },
            edges: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  from: { type: Type.STRING },
                  to: { type: Type.STRING },
                  label: { type: Type.STRING }
                },
                required: ['from', 'to']
              }
            }
          },
          required: ['nodes', 'edges']
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as AIResult;
    }
  } catch (error) {
    console.error('Gemini Flowchart Error:', error);
  }

  // Fallback
  return {
    nodes: [
      { id: 'n1', label: 'Start Request', x: 100, y: 100, type: 'start' },
      { id: 'n2', label: 'Validate JWT & Input', x: 320, y: 100, type: 'process' },
      { id: 'n3', label: 'Is Valid User?', x: 550, y: 100, type: 'decision' },
      { id: 'n4', label: 'Process Canvas Mutation', x: 780, y: 100, type: 'process' },
      { id: 'n5', label: 'Return Error 401', x: 550, y: 260, type: 'end' }
    ],
    edges: [
      { from: 'n1', to: 'n2', label: 'Init' },
      { from: 'n2', to: 'n3', label: 'Check' },
      { from: 'n3', to: 'n4', label: 'Yes' },
      { from: 'n3', to: 'n5', label: 'No' }
    ]
  };
}

/**
 * Generate Chart Data from natural language
 */
export async function generateChartData(prompt: string): Promise<AIResult> {
  const systemInstruction = `You are a data analyst. Generate a complete chart configuration based on the user prompt.
Supported chartType: 'bar', 'line', 'pie', 'donut'.
Extract title and 4-7 data points with label, value, and distinct color.`;

  try {
    const ai = getAIClient();
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Chart prompt: ${prompt}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            chartConfig: {
              type: Type.OBJECT,
              properties: {
                chartType: { type: Type.STRING },
                title: { type: Type.STRING },
                data: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      value: { type: Type.NUMBER },
                      color: { type: Type.STRING }
                    },
                    required: ['label', 'value']
                  }
                }
              },
              required: ['chartType', 'title', 'data']
            }
          },
          required: ['chartConfig']
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as AIResult;
    }
  } catch (error) {
    console.error('Gemini Chart Error:', error);
  }

  return {
    chartConfig: {
      chartType: 'bar',
      title: 'Metrics Overview',
      data: [
        { label: 'Jan', value: 32, color: '#3b82f6' },
        { label: 'Feb', value: 58, color: '#10b981' },
        { label: 'Mar', value: 89, color: '#f59e0b' },
        { label: 'Apr', value: 120, color: '#8b5cf6' }
      ]
    }
  };
}

/**
 * Edit selected text/content on elements preserving styling
 */
export async function editSelectedContent(
  selectedElementsText: string,
  instruction: string
): Promise<AIResult> {
  const systemInstruction = `You are an AI editor on an infinite whiteboard canvas.
Your job is to rewrite, refine, or transform the given text based on the user instruction.
Return only the enhanced text content.`;

  try {
    const ai = getAIClient();
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Original Text:\n"${selectedElementsText}"\n\nInstruction:\n${instruction}`,
      config: {
        systemInstruction
      }
    });

    if (response.text) {
      return { editedContent: response.text.trim() };
    }
  } catch (error) {
    console.error('Gemini Edit Error:', error);
  }

  return { editedContent: `${selectedElementsText} (Refined: ${instruction})` };
}

/**
 * Generate AI Summary of Board Elements
 */
export async function generateBoardSummary(elements: BoardElement[]): Promise<AIResult> {
  const elementSummary = elements
    .map((e) => `[Type: ${e.type}] Text: ${e.text || (e.chartConfig ? e.chartConfig.title : 'Graphic')}`)
    .join('\n');

  const systemInstruction = `You are an executive board summarizer.
Analyze the whiteboard canvas elements provided and return a structured synthesis containing:
- Key Ideas
- Strategic Decisions
- Action Items
- Strategic Insights`;

  try {
    const ai = getAIClient();
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Whiteboard Elements:\n${elementSummary}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.OBJECT,
              properties: {
                keyIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
                decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
                actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
                insights: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ['keyIdeas', 'decisions', 'actionItems', 'insights']
            }
          },
          required: ['summary']
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as AIResult;
    }
  } catch (error) {
    console.error('Gemini Summary Error:', error);
  }

  return {
    summary: {
      keyIdeas: [
        'High-speed infinite canvas using precision SVG coordinates',
        'AI-driven mindmapping, flowcharts, and chart generation',
        'Multi-user real-time collaboration with live cursor streaming'
      ],
      decisions: [
        'Adopt Socket.IO for low-latency element state sync',
        'Enforce server-side JWT verification and role-based permissions (Owner, Editor, Viewer)'
      ],
      actionItems: [
        'Finalize export formats (PNG & SVG)',
        'Conduct performance stress testing with 10,000+ canvas elements'
      ],
      insights: [
        'Combining structured diagrams with AI brainstorming accelerates product discovery cycles by 4x.'
      ]
    }
  };
}

/**
 * Convert raw meeting notes, standup transcripts, or PRDs into structured whiteboard action plans
 */
export async function generateMeetingPlan(notes: string): Promise<AIResult> {
  const systemInstruction = `You are a senior technical program manager and workshop facilitator.
Extract a clear, actionable whiteboard layout from raw meeting notes, standup transcripts, or requirement docs.
Return:
- title: concise session/sprint title
- decisions: 2-4 key decisions made
- actionItems: 3-8 concrete tasks with optional owner name (if mentioned) and priority ('low' | 'medium' | 'high')
- openQuestions: 1-3 unresolved blockers or follow-up questions`;

  try {
    const ai = getAIClient();
    if (!ai) throw new Error('GEMINI_API_KEY is not configured');
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Meeting Notes / PRD:\n${notes}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            meetingPlan: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                decisions: { type: Type.ARRAY, items: { type: Type.STRING } },
                actionItems: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      task: { type: Type.STRING },
                      owner: { type: Type.STRING },
                      priority: { type: Type.STRING }
                    },
                    required: ['task', 'priority']
                  }
                },
                openQuestions: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ['title', 'decisions', 'actionItems', 'openQuestions']
            }
          },
          required: ['meetingPlan']
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim()) as AIResult;
    }
  } catch (error) {
    console.error('Gemini Meeting Plan Error:', error);
  }

  return {
    meetingPlan: {
      title: 'Sprint Action Plan',
      decisions: [
        'Prioritize async review comments and workshop voting for release',
        'Keep real-time sync latency under 100ms via Socket.IO room broadcasts'
      ],
      actionItems: [
        { task: 'Implement pinned canvas comments & resolve workflow', owner: 'Alex', priority: 'high' },
        { task: 'Add workshop countdown timer & dot voting', owner: 'Sara', priority: 'high' },
        { task: 'Document API contracts and test export flows', owner: 'Team', priority: 'medium' }
      ],
      openQuestions: [
        'Do guest viewers need read-only access to comment threads?'
      ]
    }
  };
}
