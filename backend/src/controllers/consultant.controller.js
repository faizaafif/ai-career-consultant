const axios = require('axios');
const { aiServiceUrl } = require('../config');

/**
 * Map an axios error from the AI service to { status, message } for the client.
 * The AI service returns client-safe messages in `detail` for its own errors.
 */
const toClientError = (error, fallbackMessage) => {
  if (error.response) {
    const { status, data } = error.response;
    const detail = typeof data?.detail === 'string' ? data.detail : null;
    if (status === 422) {
      return { status: 400, message: 'Invalid request data.' };
    }
    return {
      status: status >= 500 ? status : 502,
      message: detail || fallbackMessage
    };
  }
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return { status: 504, message: 'The AI service took too long to respond. Please try again.' };
  }
  // ECONNREFUSED etc.: AI service is down or unreachable.
  return { status: 503, message: 'The AI service is unavailable. Please try again later.' };
};

/**
 * POST /api/consultant/analyze
 */
const analyzeConsultantData = async (req, res) => {
  try {
    console.log('-------------------------------');
    console.log('DATA RECEIVED FROM ANGULAR');
    console.log(JSON.stringify(req.body, null, 2));

    console.log('SENDING DATA TO AI SERVICE...');

    const aiResponse = await axios.post(
      `${aiServiceUrl}/analyze`,
      req.body,
      {
        headers: { 'Content-Type': 'application/json' },
        // AI service may retry Gemini once on malformed output.
        timeout: 120000
      }
    );

    console.log('RESPONSE RECEIVED FROM AI SERVICE');
    console.log(JSON.stringify(aiResponse.data, null, 2));

    // ✅ Return EXACT data from Python (no transformation)
    return res.status(200).json({
      success: true,
      data: aiResponse.data
    });

  } catch (error) {
    console.error('==== REAL ERROR START ====');

    if (error.response) {
      console.error('STATUS:', error.response.status);
      console.error('DATA:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('MESSAGE:', error.message);
    }

    console.error('==== REAL ERROR END ====');

    const { status, message } = toClientError(error, 'Failed to analyze career data');
    return res.status(status).json({
      success: false,
      message
    });
  }
};

/**
 * POST /api/consultant/chat
 */
const chatWithConsultant = async (req, res) => {
  try {
    console.log('-------------------------------');
    console.log('CHAT REQUEST RECEIVED FROM ANGULAR');
    console.log(JSON.stringify(req.body, null, 2));

    console.log('SENDING CHAT TO AI SERVICE...');

    const aiResponse = await axios.post(
      `${aiServiceUrl}/chat`,
      req.body,
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000
      }
    );

    console.log('CHAT RESPONSE RECEIVED FROM AI SERVICE');
    console.log(JSON.stringify(aiResponse.data, null, 2));

    return res.status(200).json({
      success: true,
      data: aiResponse.data
    });

  } catch (error) {
    console.error('==== CHAT ERROR START ====');

    if (error.response) {
      console.error('STATUS:', error.response.status);
      console.error('DATA:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('MESSAGE:', error.message);
    }

    console.error('==== CHAT ERROR END ====');

    const { status, message } = toClientError(error, 'Failed to process chat request');
    return res.status(status).json({
      success: false,
      message
    });
  }
};

module.exports = {
  analyzeConsultantData,
  chatWithConsultant
};
