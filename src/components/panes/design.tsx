import {useState, FC, useRef, Dispatch, DragEvent, useMemo, useEffect} from 'react';
import {Pane} from './pane';
import styled from 'styled-components';
import {ErrorMessage} from '../styled';
import {AccentSelect} from '../inputs/accent-select';
import {AccentSlider} from '../inputs/accent-slider';
import {AccentUploadButton} from '../inputs/accent-upload-button';
import Layouts from '../Layouts';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {faBook, faUpload, faXmark} from '@fortawesome/free-solid-svg-icons';
import {
  keyboardDefinitionV2ToVIADefinitionV2,
  isVIADefinitionV2,
  isKeyboardDefinitionV2,
  keyboardDefinitionV3ToVIADefinitionV3,
  isVIADefinitionV3,
  isKeyboardDefinitionV3,
  DefinitionVersionMap,
  VIADefinitionV2,
  VIADefinitionV3,
} from '@the-via/reader';
import type {DefinitionVersion} from '@the-via/reader';
import {
  ControlRow,
  Label,
  SubLabel,
  Detail,
  IndentedControlRow,
  SinglePaneFlexCell,
  Grid,
  SpanOverflowCell,
  MenuCell,
  Row,
  IconContainer,
} from './grid';
import {useDispatch} from 'react-redux';
import {selectDevice, ensureSupportedIds} from 'src/store/devicesSlice';
import {reloadConnectedDevices} from 'src/store/devicesThunks';
import {useAppSelector} from 'src/store/hooks';
import {
  getCustomDefinitions,
  loadCustomDefinitions,
  storeCustomDefinitions,
  unloadCustomDefinition,
} from 'src/store/definitionsSlice';
import {
  getSelectedDefinitionIndex,
  getShowMatrix,
  updateSelectedDefinitionIndex,
  updateSelectedOptionKeys,
  updateShowMatrix,
} from 'src/store/designSlice';
import {MenuContainer} from './configure-panes/custom/menu-generator';
import {MenuTooltip} from '../inputs/tooltip';
import {MessageDialog} from '../inputs/message-dialog';
import {IconButtonUnfilledContainer} from '../inputs/icon-button';
import {formatNumberAsHex} from 'src/utils/format';
import {useTranslation} from 'react-i18next';
import {detectDefinitionVersion} from 'src/utils/definition-detector';

let designWarningSeen = Number(localStorage.getItem('designWarningSeen') || 0);
let hideDesignWarning =
  sessionStorage.getItem('hideDesignWarning') || designWarningSeen > 4;

const DesignErrorMessage = styled(ErrorMessage)`
  margin: 0;
  font-style: italic;
`;

const Container = styled.div`
  display: flex;
  align-items: center;
  flex-direction: column;
  padding: 0 12px;
`;

const DesignPane = styled(Pane)`
  display: grid;
  max-width: 100vw;
  grid-template-columns: 100vw;
  grid-template-rows: min-content;
`;

const UploadIcon = styled.div`
  height: 200px;
  width: 50%;
  cursor: pointer;
  max-width: 560px;
  border-radius: 6px;
  margin: 50px 10px;
  animation-duration: 1.5s;
  animation-name: border-glow;
  animation-iteration-count: infinite;
  animation-direction: alternate;
  animation-timing-function: ease-in-out;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  svg {
    color: transparent;
    stroke-width: 8px;
    animation-duration: 1.5s;
    animation-name: text-glow;
    animation-iteration-count: infinite;
    animation-direction: alternate;
    animation-timing-function: ease-in-out;
    font-size: 100px;
  }
`;

const makeReaderPromise = (file: File): Promise<[string, string]> => {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (!reader.result) return rej();
      res([file.name, reader.result.toString()]);
    };
    reader.onerror = rej;
    reader.onabort = rej;
    reader.readAsBinaryString(file);
  });
};

const isVIADefinition = (
  definition: VIADefinitionV2 | VIADefinitionV3 | null | undefined,
): definition is VIADefinitionV2 | VIADefinitionV3 => {
  return isVIADefinitionV2(definition) || isVIADefinitionV3(definition);
};

/**
 * Imports definition files with automatic version detection.
 * Groups files by detected version and processes them separately.
 */
function importDefinitions(
  files: File[],
  dispatch: Dispatch<any>,
  setErrors: (errors: string[]) => void,
) {
  Promise.all(files.map(makeReaderPromise)).then((results) => {
    const errors: string[] = [];
    setErrors([]);

    // Group definitions by detected version
    const v2Definitions: (VIADefinitionV2 | VIADefinitionV3)[] = [];
    const v3Definitions: (VIADefinitionV2 | VIADefinitionV3)[] = [];

    for (const [fileName, result] of results) {
      try {
        const res = JSON.parse(result.toString());

        // Auto-detect version
        const detection = detectDefinitionVersion(res);

        if (!detection.isValid || !detection.version) {
          errors.push(`${fileName}: ${detection.error || 'Unknown format'}`);
          continue;
        }

        const version = detection.version;

        // Convert to VIA definition format
        const definition =
          version === 'v2'
            ? isVIADefinitionV2(res)
              ? res
              : keyboardDefinitionV2ToVIADefinitionV2(res)
            : isVIADefinitionV3(res)
            ? res
            : keyboardDefinitionV3ToVIADefinitionV3(res);

        // Add to appropriate version group
        if (version === 'v2') {
          v2Definitions.push(definition);
        } else {
          v3Definitions.push(definition);
        }
      } catch (err: any) {
        if (err.name) {
          errors.push(`${err.name}: ${err.message}`);
        } else {
          errors.push(`${err}`);
        }
      }
    }

    if (errors.length) {
      setErrors(errors);
      return;
    }

    // Process V2 definitions
    if (v2Definitions.length > 0) {
      const validV2Definitions = v2Definitions.filter(isVIADefinition);
      dispatch(
        loadCustomDefinitions({definitions: validV2Definitions, version: 'v2'}),
      );
      dispatch(
        storeCustomDefinitions({
          definitions: validV2Definitions,
          version: 'v2',
        }),
      );
      dispatch(
        ensureSupportedIds({
          productIds: validV2Definitions.map((d) => d.vendorProductId),
          version: 'v2',
        }),
      );
    }

    // Process V3 definitions
    if (v3Definitions.length > 0) {
      const validV3Definitions = v3Definitions.filter(isVIADefinition);
      dispatch(
        loadCustomDefinitions({definitions: validV3Definitions, version: 'v3'}),
      );
      dispatch(
        storeCustomDefinitions({
          definitions: validV3Definitions,
          version: 'v3',
        }),
      );
      dispatch(
        ensureSupportedIds({
          productIds: validV3Definitions.map((d) => d.vendorProductId),
          version: 'v3',
        }),
      );
    }

    if (v2Definitions.length > 0 || v3Definitions.length > 0) {
      dispatch(selectDevice(null));
      dispatch(reloadConnectedDevices());
    }
  });
}

function onDrop(
  evt: DragEvent<HTMLElement>,
  dispatch: Dispatch<any>,
  setErrors: (errors: string[]) => void,
) {
  evt.preventDefault();
  const {dataTransfer} = evt;
  if (dataTransfer?.items) {
    const items = Array.from(dataTransfer.items)
      .filter((item) => {
        return item.kind === 'file' && item.type === 'application/json';
      })
      .map((item) => item.getAsFile()) // Use DataTransferItemList interface to access the file(s)
      .filter((item) => item !== null);
    if (items.length) {
      importDefinitions(items as File[], dispatch, setErrors);
    }
  }
}

export const DesignTab: FC = () => {
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const localDefinitions = Object.values(useAppSelector(getCustomDefinitions));
  const selectedDefinitionIndex = useAppSelector(getSelectedDefinitionIndex);
  const showMatrix = useAppSelector(getShowMatrix);
  const [errors, setErrors] = useState<string[]>([]);

  // Flatten all definitions (both V2 and V3) into a single list with version info
  type FlattenedDefinition = {
    definitionMap: DefinitionVersionMap;
    version: DefinitionVersion;
    definition: VIADefinitionV2 | VIADefinitionV3;
  };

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

  const options = allDefinitions.map((item, index) => ({
    label: `${item.definition.name} (${item.version.toUpperCase()})`,
    value: index.toString(),
  }));

  // Ensure selectedDefinitionIndex is valid when definitions change
  const validIndex = useMemo(() => {
    if (allDefinitions.length === 0) return -1;
    if (selectedDefinitionIndex < 0 || selectedDefinitionIndex >= allDefinitions.length) {
      return 0; // Default to first definition if index is out of bounds
    }
    return selectedDefinitionIndex;
  }, [allDefinitions.length, selectedDefinitionIndex]);

  // Sync Redux state if the index was clamped
  useEffect(() => {
    if (validIndex !== selectedDefinitionIndex && validIndex >= 0) {
      dispatch(updateSelectedDefinitionIndex(validIndex));
    }
  }, [validIndex, selectedDefinitionIndex, dispatch]);

  const flexRef = useRef(null);
  const selectedItem = validIndex >= 0 ? allDefinitions[validIndex] : undefined;
  const definition = selectedItem?.definition;
  const definitionVersion = selectedItem?.version ?? 'v3';
  const uploadButton = useRef<HTMLInputElement>();
  return (
    <DesignPane
      onDragOver={(evt: DragEvent) => {
        evt.dataTransfer.effectAllowed = 'copyMove';
        evt.dataTransfer.dropEffect = 'none';
        evt.preventDefault();
        evt.stopPropagation();
      }}
    >
      <MessageDialog
        isOpen={!hideDesignWarning}
        onClose={() => {
          sessionStorage.setItem('hideDesignWarning', '1');
          hideDesignWarning = '1';
          designWarningSeen = designWarningSeen + 1;
          localStorage.setItem('designWarningSeen', `${designWarningSeen}`);
        }}
      >
        This feature is intended for development purposes. If your keyboard is
        not recognized automatically by VIA, please contact your keyboard's
        manufacturer or vendor.
      </MessageDialog>
      <SinglePaneFlexCell ref={flexRef}>
        {!definition && (
          <UploadIcon
            onClick={() => {
              uploadButton.current && uploadButton.current.click();
            }}
            onDrop={(evt) => onDrop(evt, dispatch, setErrors)}
            onDragOver={(evt) => {
              evt.dataTransfer.effectAllowed = 'copyMove';
              evt.dataTransfer.dropEffect = 'copy';
              evt.preventDefault();
              evt.stopPropagation();
            }}
          >
            <FontAwesomeIcon icon={faUpload} />
          </UploadIcon>
        )}
      </SinglePaneFlexCell>
      <Grid style={{overflow: 'hidden'}}>
        <MenuCell style={{pointerEvents: 'all'}}>
          <MenuContainer>
            <Row $selected={true}>
              <IconContainer>
                <FontAwesomeIcon icon={faBook} />
                <MenuTooltip>{t('Add Definition')}</MenuTooltip>
              </IconContainer>
            </Row>
          </MenuContainer>
        </MenuCell>
        <SpanOverflowCell>
          <Container>
            <ControlRow>
              <Label>{t('Load Draft Definition')}</Label>
              <Detail>
                <AccentUploadButton
                  multiple
                  inputRef={uploadButton}
                  onLoad={(files) => {
                    importDefinitions(Array.from(files), dispatch, setErrors);
                  }}
                >
                  {t('Load')}
                </AccentUploadButton>
              </Detail>
            </ControlRow>
            {definition && (
              <>
                <ControlRow>
                  <Label>{t('Shown Keyboard Definition')}</Label>
                  <Detail>
                    <AccentSelect
                      onChange={(option: any) => {
                        // Reset selected layouts when choosing a different
                        // definition
                        dispatch(updateSelectedOptionKeys([]));

                        if (option) {
                          dispatch(
                            updateSelectedDefinitionIndex(+option.value),
                          );
                        }
                      }}
                      value={options[validIndex]}
                      options={options}
                    />
                  </Detail>
                </ControlRow>
              </>
            )}
            {definition && (
              <Layouts
                definition={definition}
                onLayoutChange={(newSelectedOptionKeys) => {
                  dispatch(updateSelectedOptionKeys(newSelectedOptionKeys));
                }}
              />
            )}
            {definition && (
              <ControlRow>
                <Label>{t('Show Matrix')}</Label>
                <Detail>
                  <AccentSlider
                    isChecked={showMatrix}
                    onChange={(val) => {
                      dispatch(updateShowMatrix(val));
                    }}
                  />
                </Detail>
              </ControlRow>
            )}
            {errors.map((error: string) => (
              <IndentedControlRow>
                <DesignErrorMessage>{error}</DesignErrorMessage>
              </IndentedControlRow>
            ))}
            <ControlRow>
              <Label>{t('Draft Definitions')}</Label>
              <Detail>
                {allDefinitions.length} {t('Definitions')}
              </Detail>
            </ControlRow>
            {allDefinitions.map((item) => {
              return (
                <IndentedControlRow
                  key={`${item.version}-${item.definition.vendorProductId}`}
                >
                  <SubLabel>
                    {item.definition.name} ({item.version.toUpperCase()})
                  </SubLabel>
                  <Detail>
                    {formatNumberAsHex(item.definition.vendorProductId, 8)}
                    <IconButtonUnfilledContainer
                      onClick={() => {
                        dispatch(
                          unloadCustomDefinition({
                            id: item.definition.vendorProductId,
                            version: item.version,
                          }),
                        );
                      }}
                      style={{marginLeft: 10, borderRadius: 4}}
                    >
                      <FontAwesomeIcon icon={faXmark} size={'lg'} />
                    </IconButtonUnfilledContainer>
                  </Detail>
                </IndentedControlRow>
              );
            })}
          </Container>
        </SpanOverflowCell>
      </Grid>
    </DesignPane>
  );
};
