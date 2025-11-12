// services/pokemonApiService.ts

import { GoogleGenAI, Modality } from "@google/genai";
import { Pokemon, PokemonStatus, PokemonRarity, ApiErrorResponse } from '../types';

const API_BASE_URL = 'https://epsi.journeesdecouverte.fr:22222/v1'; // Changed to HTTPS
const AUTH_TOKEN = 'EPSI'; // Statically defined Bearer token as per docs/03-authentication.md
const REQUEST_TIMEOUT = 30000; // 30 seconds timeout for the API request

/**
 * Service for interacting with the external Pokémon generation API and AI model for fusions.
 */
export class PokemonApiService {
  private ai: GoogleGenAI;

  constructor() {
    // Initialize GoogleGenAI client here. Assumes process.env.API_KEY is available.
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  /**
   * Generates a new Pokémon by calling the external API.
   * Handles authentication, timeouts, and error responses.
   * @returns A promise that resolves with the generated Pokemon object.
   * @throws {Error} if the API call fails or returns an error.
   */
  public async generatePokemon(): Promise<Pokemon> {
    const url = `${API_BASE_URL}/generate`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${AUTH_TOKEN}`,
        },
        // Explicitly setting mode to 'cors' although it's the default for cross-origin requests.
        // This makes it clear that we expect CORS behavior.
        mode: 'cors',
        signal: controller.signal, // Add AbortController signal for timeout
      });

      clearTimeout(timeoutId); // Clear the timeout as the request completed

      if (!res.ok) {
        const errorData: ApiErrorResponse = await res.json().catch(() => ({
          error: {
            code: 'UNKNOWN_ERROR',
            message: `HTTP error! Status: ${res.status}`,
            timestamp: new Date().toISOString()
          }
        }));
        console.error('API Error Response:', errorData); // Clarified console log
        throw new Error(errorData?.error?.message || `Failed to generate Pokémon (HTTP ${res.status})`);
      }

      const data = await res.json();

      // Validate and transform API response to match internal Pokemon interface
      if (!data || !data.imageBase64 || !data.metadata || !data.metadata.id || !data.metadata.name || !data.metadata.rarity || !data.generatedAt) {
        throw new Error('Invalid API response format received: missing expected fields.'); // More specific validation error
      }

      const pokemon: Pokemon = {
        id: data.metadata.id,
        name: data.metadata.name,
        rarity: data.metadata.rarity as PokemonRarity, // Cast to PokemonRarity enum
        imageBase64: data.imageBase64,
        generatedAt: data.generatedAt,
        status: PokemonStatus.OWNED, // New Pokémon are always owned initially
      };

      return pokemon;

    } catch (error) {
      clearTimeout(timeoutId); // Ensure timeout is cleared on any error
      console.error('Network or API processing error:', error); // Log the raw error object for more detail
      
      if ((error as Error).name === 'AbortError') {
        throw new Error(`The Pokémon generation request timed out after ${REQUEST_TIMEOUT / 1000} seconds. The API might be busy, please try again later.`);
      }

      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        throw new Error(
          'Could not connect to the Pokémon API. This might be a network issue, the API server being down, or a self-signed HTTPS certificate. If the API uses a self-signed certificate, please try opening ' +
          API_BASE_URL + '/generate' + 
          ' in a new browser tab and accepting the security warning, then refresh this page. Also, verify the API server has correct CORS configuration for your client application\'s origin.'
        );
      }
      throw error; // Re-throw other errors
    }
  }

  /**
   * Generates a new Pokémon image by fusing two parent Pokémon using an AI model.
   * @param p1 The first parent Pokémon.
   * @param p2 The second parent Pokémon.
   * @returns A promise that resolves with the base64 string of the generated image.
   * @throws {Error} if the image generation fails.
   */
  public async generateFusedPokemonImage(p1: Pokemon, p2: Pokemon): Promise<string> {
    const prompt = `A digital art of a new Pokémon that is a fusion of a '${p1.name}' and a '${p2.name}'. Combine their key visual features into a single, cohesive creature. Vibrant colors, dynamic pose, on a simple white background.`;

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [{ text: prompt }],
        },
        config: {
          responseModalities: [Modality.IMAGE],
        },
      });

      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return part.inlineData.data; // This is the base64 string
        }
      }

      throw new Error('No image data received from the AI model.');
    } catch (error) {
      console.error('Error generating fused Pokémon image:', error);
      throw new Error(`Failed to generate fused image: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export const pokemonApiService = new PokemonApiService();
