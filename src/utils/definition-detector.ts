import {
  isKeyboardDefinitionV2,
  isVIADefinitionV2,
  isKeyboardDefinitionV3,
  isVIADefinitionV3,
} from '@the-via/reader';
import type {DefinitionVersion} from '@the-via/reader';

export type DetectionResult = {
  version: DefinitionVersion | null;
  isValid: boolean;
  error?: string;
};

/**
 * Detects the version of a keyboard/VIA definition JSON object.
 * Tries V3 first (newer format), then falls back to V2.
 *
 * @param jsonObject - The parsed JSON object to detect
 * @returns DetectionResult with version ('v2' | 'v3' | null) and validation status
 */
export function detectDefinitionVersion(jsonObject: unknown): DetectionResult {
  // Try V3 first (newer format, preferred)
  if (isKeyboardDefinitionV3(jsonObject) || isVIADefinitionV3(jsonObject)) {
    return {version: 'v3', isValid: true};
  }

  // Fall back to V2
  if (isKeyboardDefinitionV2(jsonObject) || isVIADefinitionV2(jsonObject)) {
    return {version: 'v2', isValid: true};
  }

  // Collect validation errors for debugging
  const errors = [
    ...(isKeyboardDefinitionV3.errors || []),
    ...(isVIADefinitionV3.errors || []),
    ...(isKeyboardDefinitionV2.errors || []),
    ...(isVIADefinitionV2.errors || []),
  ];

  const errorMessage =
    errors.length > 0
      ? errors.map((e) => `${e.dataPath || 'Object'}: ${e.message}`).join('; ')
      : 'Unknown format - not a valid V2 or V3 definition';

  return {
    version: null,
    isValid: false,
    error: errorMessage,
  };
}
