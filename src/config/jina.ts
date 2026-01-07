import axios from 'axios';
import { JINA_API_KEY } from './config';

// Minimal Jina search helper
export async function jinaSearch(query: string, maxRetries = 3) {
    try {
      const response = await axios.get('https://s.jina.ai/', {
        params: { q: query },
        headers: {
          'Accept': 'application/json',
          'Authorization': `Bearer ${JINA_API_KEY}`,
        },
        timeout: 30000,
      });
      return response.data;
    } catch (error: any) {
      throw error;
    }
  }
