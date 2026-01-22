import {describe, it, expect} from 'vitest';
import {detectDefinitionVersion, DetectionResult} from './definition-detector';

// Minimal V2 KeyboardDefinition fixture - the format users upload
const validKeyboardDefinitionV2 = {
  name: 'Test Keyboard V2',
  vendorId: '0x1234',
  productId: '0x5678',
  lighting: 'none',
  matrix: {rows: 5, cols: 15},
  layouts: {
    keymap: [
      [{c: '#aaaaaa', w: 1.5}, '0,0', '0,1', '0,2'],
    ],
    labels: [],
  },
};

// Minimal V3 KeyboardDefinition fixture - the format users upload
const validKeyboardDefinitionV3 = {
  name: 'Test Keyboard V3',
  vendorId: '0x1234',
  productId: '0x5678',
  firmwareVersion: 1,
  matrix: {rows: 5, cols: 15},
  menus: ['qmk_rgb_matrix'],
  keycodes: ['qmk_lighting'],
  layouts: {
    keymap: [
      [{c: '#aaaaaa', w: 1.5}, '0,0', '0,1', '0,2'],
    ],
    labels: [],
  },
};

// V3 without optional menus/keycodes (still V3 due to firmwareVersion)
const minimalKeyboardDefinitionV3 = {
  name: 'Minimal V3 Keyboard',
  vendorId: '0xABCD',
  productId: '0x1234',
  firmwareVersion: 2,
  matrix: {rows: 4, cols: 12},
  layouts: {
    keymap: [['0,0']],
  },
};

// Invalid definitions
const invalidDefinition = {
  name: 'Invalid',
  // Missing required fields: vendorId, productId, matrix, layouts
};

const partiallyInvalidDefinition = {
  name: 'Partial',
  vendorId: '0x1234',
  productId: '0x5678',
  // Missing matrix and layouts
};

const emptyObject = {};

const notAnObject = 'not an object';

describe('detectDefinitionVersion', () => {
  describe('V3 Detection', () => {
    it('should detect KeyboardDefinitionV3 format with menus and keycodes', () => {
      const result = detectDefinitionVersion(validKeyboardDefinitionV3);
      expect(result.version).toBe('v3');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should detect minimal KeyboardDefinitionV3 with firmwareVersion', () => {
      const result = detectDefinitionVersion(minimalKeyboardDefinitionV3);
      expect(result.version).toBe('v3');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should prefer V3 detection before falling back to V2', () => {
      // V3 should be detected first since we check for it before V2
      const result = detectDefinitionVersion(validKeyboardDefinitionV3);
      expect(result.version).toBe('v3');
    });
  });

  describe('V2 Detection', () => {
    it('should detect KeyboardDefinitionV2 format with lighting', () => {
      const result = detectDefinitionVersion(validKeyboardDefinitionV2);
      expect(result.version).toBe('v2');
      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should detect V2 when definition has lighting but no firmwareVersion', () => {
      const v2WithLighting = {
        ...validKeyboardDefinitionV2,
        lighting: 'qmk_backlight',
      };
      const result = detectDefinitionVersion(v2WithLighting);
      expect(result.version).toBe('v2');
      expect(result.isValid).toBe(true);
    });
  });

  describe('Invalid Definitions', () => {
    it('should return invalid for definition missing required fields', () => {
      const result = detectDefinitionVersion(invalidDefinition);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should return invalid for partially complete definition', () => {
      const result = detectDefinitionVersion(partiallyInvalidDefinition);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should return invalid for empty object', () => {
      const result = detectDefinitionVersion(emptyObject);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should return invalid for non-object input', () => {
      const result = detectDefinitionVersion(notAnObject);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
    });

    it('should return invalid for null input', () => {
      const result = detectDefinitionVersion(null);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
    });

    it('should return invalid for undefined input', () => {
      const result = detectDefinitionVersion(undefined);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
    });

    it('should return invalid for array input', () => {
      const result = detectDefinitionVersion([]);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
    });

    it('should return invalid for numeric input', () => {
      const result = detectDefinitionVersion(42);
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
    });
  });

  describe('Return Type Structure', () => {
    it('should return DetectionResult with correct shape for valid V3 input', () => {
      const result = detectDefinitionVersion(validKeyboardDefinitionV3);
      expect(result).toHaveProperty('version');
      expect(result).toHaveProperty('isValid');
      expect(['v2', 'v3', null]).toContain(result.version);
      expect(typeof result.isValid).toBe('boolean');
    });

    it('should return DetectionResult with correct shape for valid V2 input', () => {
      const result = detectDefinitionVersion(validKeyboardDefinitionV2);
      expect(result).toHaveProperty('version');
      expect(result).toHaveProperty('isValid');
      expect(result.version).toBe('v2');
      expect(result.isValid).toBe(true);
    });

    it('should return DetectionResult with error message for invalid input', () => {
      const result = detectDefinitionVersion(invalidDefinition);
      expect(result).toHaveProperty('error');
      expect(typeof result.error).toBe('string');
      expect(result.error!.length).toBeGreaterThan(0);
    });

    it('should not have error property for valid input', () => {
      const result = detectDefinitionVersion(validKeyboardDefinitionV3);
      expect(result.error).toBeUndefined();
    });
  });

  describe('Edge Cases', () => {
    it('should reject definition with extra properties (strict validation)', () => {
      // The @the-via/reader validators use strict JSON schema that disallows additional properties
      const definitionWithExtras = {
        ...validKeyboardDefinitionV3,
        extraProperty: 'causes validation failure',
        anotherExtra: 123,
      };
      const result = detectDefinitionVersion(definitionWithExtras);
      // Strict validation rejects definitions with extra properties
      expect(result.version).toBeNull();
      expect(result.isValid).toBe(false);
    });

    it('should handle definition with nested objects', () => {
      const result = detectDefinitionVersion(validKeyboardDefinitionV2);
      expect(result.isValid).toBe(true);
    });

    it('should handle deeply nested layout structures', () => {
      const deeplyNested = {
        name: 'Deep V2',
        vendorId: '0x1234',
        productId: '0x5678',
        lighting: 'none',
        matrix: {rows: 2, cols: 4},
        layouts: {
          keymap: [
            [{c: '#aaa', w: 1}, '0,0', {x: 0.25}, '0,1'],
            ['1,0', '1,1', '1,2', '1,3'],
          ],
          labels: [['Option A', 'Option B']],
        },
      };
      const result = detectDefinitionVersion(deeplyNested);
      expect(result.version).toBe('v2');
      expect(result.isValid).toBe(true);
    });
  });

  describe('Real-world Definition Formats', () => {
    it('should detect V3 definition with menus array (common format)', () => {
      // Similar to real keyboard definitions with RGB matrix menus
      const v3WithMenus = {
        name: 'Akko 5108',
        vendorId: '0xFFFE',
        productId: '0x000D',
        matrix: {rows: 6, cols: 21},
        firmwareVersion: 1,
        keycodes: ['qmk_lighting'],
        menus: ['qmk_rgb_matrix'],
        layouts: {
          keymap: [
            [{c: '#777777'}, '0,0', {x: 1, c: '#aaaaaa'}, '0,1', '0,2', '0,3', '0,4'],
          ],
        },
      };
      const result = detectDefinitionVersion(v3WithMenus);
      expect(result.version).toBe('v3');
      expect(result.isValid).toBe(true);
    });

    it('should detect V2 definition with lighting property', () => {
      // V2 definitions use "lighting" instead of "menus"
      const v2WithLighting = {
        name: 'akb/ogr',
        vendorId: '0x414B',
        productId: '0x4F47',
        matrix: {rows: 5, cols: 18},
        lighting: 'none',
        layouts: {
          keymap: [
            [{c: '#777777'}, '0,0', '0,1', {c: '#cccccc'}, '0,2', '0,3', '0,4'],
          ],
        },
      };
      const result = detectDefinitionVersion(v2WithLighting);
      expect(result.version).toBe('v2');
      expect(result.isValid).toBe(true);
    });

    it('should correctly distinguish V2 and V3 with similar structures', () => {
      // Both have similar base properties, but V3 has firmwareVersion
      const baseDefinition = {
        name: 'Test Keyboard',
        vendorId: '0x1234',
        productId: '0x5678',
        matrix: {rows: 4, cols: 12},
        layouts: {
          keymap: [['0,0', '0,1', '0,2']],
        },
      };

      // V2 variant with lighting
      const v2Variant = {...baseDefinition, lighting: 'none'};
      const v2Result = detectDefinitionVersion(v2Variant);
      expect(v2Result.version).toBe('v2');

      // V3 variant with firmwareVersion
      const v3Variant = {...baseDefinition, firmwareVersion: 1};
      const v3Result = detectDefinitionVersion(v3Variant);
      expect(v3Result.version).toBe('v3');
    });

    it('should handle V3 with custom menus object', () => {
      const v3WithCustomMenus = {
        name: 'Custom Menu Keyboard',
        vendorId: '0xABCD',
        productId: '0x1234',
        firmwareVersion: 2,
        matrix: {rows: 5, cols: 15},
        keycodes: ['qmk_lighting'],
        menus: [
          {
            label: 'Lighting',
            content: [
              {
                label: 'Backlight',
                content: [
                  {
                    label: 'Brightness',
                    type: 'range',
                    options: [0, 200],
                    content: ['id_qmk_rgb_matrix_brightness', 3, 1],
                  },
                ],
              },
            ],
          },
        ],
        layouts: {
          keymap: [['0,0']],
        },
      };
      const result = detectDefinitionVersion(v3WithCustomMenus);
      expect(result.version).toBe('v3');
      expect(result.isValid).toBe(true);
    });
  });
});
