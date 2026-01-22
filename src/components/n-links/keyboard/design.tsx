import type {
  DefinitionVersionMap,
  VIADefinitionV2,
  VIADefinitionV3,
  DefinitionVersion,
} from '@the-via/reader';
import {useMemo} from 'react';
import {getCustomDefinitions} from 'src/store/definitionsSlice';
import {
  getDesignSelectedOptionKeys,
  getSelectedDefinitionIndex,
  getShowMatrix,
} from 'src/store/designSlice';
import {useAppSelector} from 'src/store/hooks';
import {DisplayMode, NDimension} from 'src/types/keyboard-rendering';
import {getKeyboardCanvas} from './configure';

const EMPTY_ARR = [] as any[];
const DesignKeyboard = (props: {
  containerDimensions?: DOMRect;
  definition: VIADefinitionV2 | VIADefinitionV3;
  showMatrix?: boolean;
  selectedOptionKeys: number[];
  nDimension: NDimension;
}) => {
  const {containerDimensions, showMatrix, definition, selectedOptionKeys} =
    props;
  const {keys, optionKeys} = definition.layouts;
  if (!containerDimensions) {
    return null;
  }

  const displayedOptionKeys = useMemo(
    () =>
      optionKeys
        ? Object.entries(optionKeys).flatMap(([key, options]) => {
            const optionKey = parseInt(key);

            // If a selection option has been set for this optionKey, use that
            return selectedOptionKeys[optionKey]
              ? options[selectedOptionKeys[optionKey]]
              : options[0];
          })
        : [],
    [optionKeys, selectedOptionKeys],
  );

  const displayedKeys = useMemo(() => {
    return [...keys, ...displayedOptionKeys];
  }, [keys, displayedOptionKeys]);
  const KeyboardCanvas = getKeyboardCanvas(props.nDimension);
  return (
    <KeyboardCanvas
      matrixKeycodes={EMPTY_ARR}
      keys={displayedKeys}
      selectable={false}
      definition={definition}
      containerDimensions={containerDimensions}
      mode={DisplayMode.Design}
      showMatrix={showMatrix}
    />
  );
};

// Type for flattened definition with version info
type FlattenedDefinition = {
  definitionMap: DefinitionVersionMap;
  version: DefinitionVersion;
  definition: VIADefinitionV2 | VIADefinitionV3;
};

export const Design = (props: {
  dimensions?: DOMRect;
  nDimension: NDimension;
}) => {
  const localDefinitions = Object.values(useAppSelector(getCustomDefinitions));
  const selectedDefinitionIndex = useAppSelector(getSelectedDefinitionIndex);
  const selectedOptionKeys = useAppSelector(getDesignSelectedOptionKeys);
  const showMatrix = useAppSelector(getShowMatrix);

  // Flatten all definitions (both V2 and V3) into a single list
  // This matches the approach in design.tsx pane
  const allDefinitions: FlattenedDefinition[] = useMemo(() => {
    const result: FlattenedDefinition[] = [];
    for (const definitionMap of localDefinitions) {
      if (definitionMap.v3) {
        result.push({
          definitionMap,
          version: 'v3',
          definition: definitionMap.v3,
        });
      }
      if (definitionMap.v2) {
        result.push({
          definitionMap,
          version: 'v2',
          definition: definitionMap.v2,
        });
      }
    }
    return result;
  }, [localDefinitions]);

  // Get the selected definition from the flattened list
  const selectedItem =
    selectedDefinitionIndex >= 0 && selectedDefinitionIndex < allDefinitions.length
      ? allDefinitions[selectedDefinitionIndex]
      : allDefinitions[0]; // Default to first if index is invalid

  const definition = selectedItem?.definition;

  return (
    definition && (
      <DesignKeyboard
        containerDimensions={props.dimensions}
        definition={definition}
        selectedOptionKeys={selectedOptionKeys}
        showMatrix={showMatrix}
        nDimension={props.nDimension}
      />
    )
  );
};
