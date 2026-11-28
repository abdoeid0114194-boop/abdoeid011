import test from 'node:test';
import assert from 'node:assert/strict';
import { isFallbackEligibleError, isNonRetryableAuthError } from './geminiAdapter';

test('isNonRetryableAuthError detects missing, invalid, and unsupported token errors', () => {
  assert.equal(isNonRetryableAuthError(new Error('GEMINI_API_KEY_MISSING')), true);
  assert.equal(isNonRetryableAuthError(new Error('401 UNAUTHENTICATED ACCESS_TOKEN_TYPE_UNSUPPORTED')), true);
  assert.equal(isNonRetryableAuthError(new Error('403 PERMISSION_DENIED')), true);
  assert.equal(isNonRetryableAuthError(new Error('503 UNAVAILABLE')), false);
});

test('isFallbackEligibleError allows fallback on transient/empty/404 errors but never on auth errors', () => {
  assert.equal(isFallbackEligibleError(new Error('503 UNAVAILABLE high demand')), true);
  assert.equal(isFallbackEligibleError(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(isFallbackEligibleError(new Error('404 NOT_FOUND')), true);
  assert.equal(isFallbackEligibleError(new Error('EMPTY_MODEL_RESPONSE')), true);

  assert.equal(isFallbackEligibleError(new Error('401 UNAUTHENTICATED')), false);
  assert.equal(isFallbackEligibleError(new Error('ACCESS_TOKEN_TYPE_UNSUPPORTED')), false);
  assert.equal(isFallbackEligibleError(new Error('GEMINI_API_KEY_MISSING')), false);
});
