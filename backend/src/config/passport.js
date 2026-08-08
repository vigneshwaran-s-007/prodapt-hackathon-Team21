// src/config/passport.js — Passport Google OAuth strategy (stateless, no sessions).
//
// The strategy is only registered when real Google credentials are present, so
// the app still boots for teammates who only use dev-login. The verify callback
// turns the Google profile into our { jwt, refreshToken, isNewUser } payload.

const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const env = require('../config/env');
const authService = require('../services/auth.service');

if (env.googleConfigured) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.google.clientId,
        clientSecret: env.google.clientSecret,
        callbackURL: env.google.callbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails && profile.emails[0] && profile.emails[0].value;
          const result = await authService.loginWithGoogleProfile({
            google_id: profile.id,
            email: email || `${profile.id}@google.local`,
            name: profile.displayName || 'Google User',
          });
          done(null, result); // result becomes req.user in the callback route
        } catch (err) {
          done(err);
        }
      }
    )
  );
}

module.exports = passport;
