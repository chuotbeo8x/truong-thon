const app = require('./app.json');

const rawBaseUrl = process.env.EXPO_BASE_URL?.trim();
const cleanBase = rawBaseUrl ? rawBaseUrl.replace(/^\/+|\/+$/g, '') : '';
const baseUrl = cleanBase ? `/${cleanBase}` : undefined;

module.exports = {
  ...app,
  expo: {
    ...app.expo,
    experiments: {
      ...app.expo.experiments,
      ...(baseUrl ? { baseUrl } : {}),
    },
  },
};
