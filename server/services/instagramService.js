const axios = require('axios');

const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v21.0';
const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_VERSION}`;
const IG_GRAPH_BASE_URL = `https://graph.instagram.com/${GRAPH_VERSION}`;
const OAUTH_DIALOG_URL = `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`;

function getApiBaseForToken(accessToken) {
  return /^IG/i.test(String(accessToken || '').trim()) ? IG_GRAPH_BASE_URL : GRAPH_BASE_URL;
}

// Official Meta permissions for Instagram Graph API with Facebook Login
const REQUIRED_SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
  'pages_show_list',
  'pages_read_engagement',
];

function extractMetaError(error, fallbackMessage) {
  const metaErr = error.response?.data?.error;
  if (metaErr) {
    const codeText = metaErr.code ? ` (code ${metaErr.code})` : '';
    return `${metaErr.message || fallbackMessage}${codeText}`;
  }
  return error.message || fallbackMessage;
}

// Build the official Meta OAuth URL (supports Unified Login config_id or classic scopes)
function getFacebookAuthUrl(stateToken) {
  const appId = process.env.META_APP_ID;
  const redirectUri = process.env.META_REDIRECT_URI;
  const configId = process.env.META_CONFIG_ID;

  if (!appId || !redirectUri) {
    const err = new Error('META_APP_ID and META_REDIRECT_URI must be set in server/.env.');
    err.statusCode = 500;
    throw err;
  }

  const params = new URLSearchParams({
    client_id: appId.trim(),
    redirect_uri: redirectUri.trim(),
    response_type: 'code',
    state: stateToken,
  });

  if (configId && configId.trim()) {
    params.set('config_id', configId.trim());
  } else {
    params.set('scope', REQUIRED_SCOPES.join(','));
  }

  return `${OAUTH_DIALOG_URL}?${params.toString()}`;
}

// Upgrade a short-lived Facebook user token to a 60-day long-lived token
async function exchangeForLongLivedToken(shortLivedToken) {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;

  if (!appId || !appSecret) {
    return {
      accessToken: shortLivedToken,
      expiresAt: null,
    };
  }

  try {
    const response = await axios.get(`${GRAPH_BASE_URL}/oauth/access_token`, {
      params: {
        grant_type: 'fb_exchange_token',
        client_id: appId.trim(),
        client_secret: appSecret.trim(),
        fb_exchange_token: shortLivedToken,
      },
      timeout: 15000,
    });

    const accessToken = response.data?.access_token || shortLivedToken;
    const expiresInSeconds = Number(response.data?.expires_in);
    const expiresAt = expiresInSeconds
      ? new Date(Date.now() + expiresInSeconds * 1000)
      : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

    return { accessToken, expiresAt };
  } catch (error) {
    const wrapped = new Error(`Meta token exchange failed: ${extractMetaError(error, 'Unknown error')}`);
    wrapped.statusCode = 502;
    throw wrapped;
  }
}

// Exchange OAuth authorization code -> short-lived token -> 60-day long-lived token
async function exchangeCodeForToken(code) {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const redirectUri = process.env.META_REDIRECT_URI;

  if (!appId || !appSecret || !redirectUri) {
    const err = new Error('META_APP_ID, META_APP_SECRET, and META_REDIRECT_URI are required in server/.env.');
    err.statusCode = 500;
    throw err;
  }

  try {
    const response = await axios.get(`${GRAPH_BASE_URL}/oauth/access_token`, {
      params: {
        client_id: appId.trim(),
        redirect_uri: redirectUri.trim(),
        client_secret: appSecret.trim(),
        code,
      },
      timeout: 15000,
    });

    const token = response.data?.access_token;
    if (!token) {
      throw new Error('Meta did not return an access token.');
    }

    // Upgrade short-lived Facebook user token when supported; keep Unified Login System User tokens as-is
    try {
      return await exchangeForLongLivedToken(token);
    } catch {
      return { accessToken: token, expiresAt: null };
    }
  } catch (error) {
    if (error.statusCode) throw error;
    const wrapped = new Error(`Meta OAuth callback failed: ${extractMetaError(error, 'Invalid code')}`);
    wrapped.statusCode = 400;
    throw wrapped;
  }
}

// Find the connected Instagram Business or Creator account (supports IG tokens, Unified Login & Facebook Pages)
async function fetchInstagramAccount(accessToken, manualIgAccountId = null) {
  const apiBase = getApiBaseForToken(accessToken);

  // 0. If token is an Instagram Login token (IG...), query graph.instagram.com/me
  if (apiBase === IG_GRAPH_BASE_URL) {
    try {
      const igMe = await axios.get(`${IG_GRAPH_BASE_URL}/me`, {
        params: {
          fields: 'user_id,username',
          access_token: accessToken,
        },
        timeout: 15000,
      });

      const igId = igMe.data?.user_id || igMe.data?.id || manualIgAccountId;
      if (igId) {
        return {
          igAccountId: String(igId),
          igUsername: igMe.data?.username || null,
          pageName: null,
        };
      }
    } catch (err) {
      const wrapped = new Error(
        `Failed to verify Instagram token: ${extractMetaError(err, 'Invalid access token')}`
      );
      wrapped.statusCode = 401;
      throw wrapped;
    }
  }

  // 1. Try Unified Login edge: /me/assigned_instagram_accounts
  try {
    const unifiedRes = await axios.get(`${GRAPH_BASE_URL}/me/assigned_instagram_accounts`, {
      params: {
        fields: 'id,username',
        access_token: accessToken,
      },
      timeout: 15000,
    });

    const assigned = unifiedRes.data?.data || [];
    if (assigned.length > 0 && assigned[0].id) {
      return {
        igAccountId: assigned[0].id,
        igUsername: assigned[0].username || null,
        pageName: null,
      };
    }
  } catch (err) {
    // If token itself is invalid/expired (401), fail immediately; otherwise fall back
    if (err.response?.status === 401) {
      const wrapped = new Error(
        `Invalid or expired Meta access token: ${extractMetaError(err, 'Unauthorized')}`
      );
      wrapped.statusCode = 401;
      throw wrapped;
    }
  }

  // 2. Fallback: Classic Facebook Login via /me/accounts
  try {
    const response = await axios.get(`${GRAPH_BASE_URL}/me/accounts`, {
      params: {
        fields: 'id,name,instagram_business_account{id,username}',
        access_token: accessToken,
      },
      timeout: 15000,
    });

    const pages = response.data?.data || [];
    const pageWithIg = pages.find((page) => page.instagram_business_account?.id);

    if (pageWithIg) {
      return {
        igAccountId: pageWithIg.instagram_business_account.id,
        igUsername: pageWithIg.instagram_business_account.username || null,
        pageName: pageWithIg.name || null,
      };
    }
  } catch (error) {
    if (!manualIgAccountId) {
      const wrapped = new Error(
        `Failed to verify Instagram account with Meta: ${extractMetaError(error, 'Invalid access token')}`
      );
      wrapped.statusCode = error.response?.status === 400 || error.response?.status === 401 ? 401 : 502;
      throw wrapped;
    }
  }

  // 3. Fallback: If user supplied their Instagram Account ID directly (e.g. from Meta Dashboard)
  if (manualIgAccountId) {
    try {
      const directRes = await axios.get(`${apiBase}/${String(manualIgAccountId).trim()}`, {
        params: {
          fields: 'id,username',
          access_token: accessToken,
        },
        timeout: 15000,
      });

      return {
        igAccountId: String(directRes.data?.id || manualIgAccountId).trim(),
        igUsername: directRes.data?.username || null,
        pageName: null,
      };
    } catch (err) {
      const wrapped = new Error(
        `Could not verify Instagram ID ${manualIgAccountId}: ${extractMetaError(err, 'Invalid ID or token')}`
      );
      wrapped.statusCode = 400;
      throw wrapped;
    }
  }

  const err = new Error(
    'No Instagram Business or Creator account found automatically. Try entering your Instagram Account ID (shown under your username in Meta Developers).'
  );
  err.statusCode = 400;
  throw err;
}

// Meta Instagram image publishing expects JPEG format; Cloudinary can convert PNG/WEBP on the fly
function formatPublicImageUrlForInstagram(imageUrl) {
  const trimmed = String(imageUrl || '').trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    throw new Error('A valid public HTTP/HTTPS imageUrl is required to publish on Instagram.');
  }

  if (
    trimmed.includes('res.cloudinary.com') &&
    trimmed.includes('/upload/') &&
    !trimmed.includes('/upload/f_jpg')
  ) {
    return trimmed.replace('/upload/', '/upload/f_jpg,q_auto/');
  }

  return trimmed;
}

// Combine caption and hashtags cleanly within Instagram's 2,200-character limit
function buildInstagramCaption(post) {
  const base = (post.instagramCaption || post.caption || '').trim();
  const tags = Array.isArray(post.hashtags) ? post.hashtags.filter(Boolean) : [];

  if (!base) {
    throw new Error('Post must have an Instagram caption before publishing.');
  }

  const missingTags = tags.filter((tag) => !base.toLowerCase().includes(tag.toLowerCase()));
  const fullCaption = missingTags.length > 0 ? `${base}\n\n${missingTags.join(' ')}` : base;

  return fullCaption.slice(0, 2200);
}

// Step 1 of Meta publishing: create a media container
async function createMediaContainer(igAccountId, accessToken, imageUrl, caption) {
  const apiBase = getApiBaseForToken(accessToken);
  try {
    const response = await axios.post(
      `${apiBase}/${igAccountId}/media`,
      null,
      {
        params: {
          image_url: imageUrl,
          caption,
          access_token: accessToken,
        },
        timeout: 20000,
      }
    );

    const creationId = response.data?.id;
    if (!creationId) {
      throw new Error('Meta did not return a media container ID.');
    }

    return creationId;
  } catch (error) {
    throw new Error(`Instagram container creation failed: ${extractMetaError(error, 'Meta error')}`);
  }
}

// Step 2 of Meta publishing: check container status until FINISHED
async function waitForContainerReady(containerId, accessToken) {
  const apiBase = getApiBaseForToken(accessToken);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await axios.get(`${apiBase}/${containerId}`, {
        params: {
          fields: 'status_code',
          access_token: accessToken,
        },
        timeout: 15000,
      });

      const statusCode = response.data?.status_code;
      if (!statusCode || statusCode === 'FINISHED') {
        return;
      }

      if (statusCode === 'ERROR' || statusCode === 'EXPIRED') {
        throw new Error(`Instagram media container failed with status: ${statusCode}`);
      }

      await new Promise((resolve) => setTimeout(resolve, 2000));
    } catch (error) {
      if (error.message.includes('status:')) throw error;
      throw new Error(`Failed checking Instagram container status: ${extractMetaError(error, 'Meta error')}`);
    }
  }

  throw new Error('Instagram media container is still processing. Please try again shortly.');
}

// Step 3 of Meta publishing: publish the ready media container
async function publishMediaContainer(igAccountId, accessToken, creationId) {
  const apiBase = getApiBaseForToken(accessToken);
  try {
    const response = await axios.post(
      `${apiBase}/${igAccountId}/media_publish`,
      null,
      {
        params: {
          creation_id: creationId,
          access_token: accessToken,
        },
        timeout: 20000,
      }
    );

    const igMediaId = response.data?.id;
    if (!igMediaId) {
      throw new Error('Meta did not confirm publishing with a media ID.');
    }

    return { igMediaId };
  } catch (error) {
    throw new Error(`Instagram media publish failed: ${extractMetaError(error, 'Meta error')}`);
  }
}

// Complete Instagram publishing workflow for a post + user
async function publishPostToInstagram(post, user) {
  if (!user || !user.igAccountId || !user.igAccessToken) {
    const err = new Error('Instagram account is not connected. Connect your account first.');
    err.statusCode = 400;
    throw err;
  }

  if (user.igTokenExpiresAt && new Date(user.igTokenExpiresAt) <= new Date()) {
    const err = new Error('Instagram access token has expired. Please reconnect your Instagram account.');
    err.statusCode = 401;
    throw err;
  }

  // Auto-refresh token if within 7 days of expiry and Meta App credentials are available
  let activeToken = user.igAccessToken;
  const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  if (
    user.igTokenExpiresAt &&
    new Date(user.igTokenExpiresAt) <= sevenDaysFromNow &&
    process.env.META_APP_ID &&
    process.env.META_APP_SECRET
  ) {
    try {
      const refreshed = await exchangeForLongLivedToken(activeToken);
      activeToken = refreshed.accessToken;
      user.igAccessToken = refreshed.accessToken;
      user.igTokenExpiresAt = refreshed.expiresAt;
      await user.save();
    } catch {
      // Continue with current valid token if refresh fails before expiry
    }
  }

  const publicImageUrl = formatPublicImageUrlForInstagram(post.imageUrl);
  const caption = buildInstagramCaption(post);

  const creationId = await createMediaContainer(
    user.igAccountId,
    activeToken,
    publicImageUrl,
    caption
  );
  await waitForContainerReady(creationId, activeToken);
  const { igMediaId } = await publishMediaContainer(user.igAccountId, activeToken, creationId);

  return { igMediaId };
}

module.exports = {
  getFacebookAuthUrl,
  exchangeCodeForToken,
  exchangeForLongLivedToken,
  fetchInstagramAccount,
  publishPostToInstagram,
};
