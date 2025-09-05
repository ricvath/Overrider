// Selective Instance Override Manager
// This plugin allows users to selectively reset component instance overrides

figma.showUI(__html__, { width: 400, height: 500, themeColors: true });

interface PluginMessage {
  type: string;
  [key: string]: any;
}

interface Override {
  property: string;
  instanceValue: any;
  mainValue: any;
  displayInstanceValue: string;
  displayMainValue: string;
}

figma.ui.onmessage = (msg: PluginMessage) => {
  switch (msg.type) {
    case 'get-selection-info':
      handleSelectionInfo();
      break;
    case 'analyze-overrides':
      analyzeOverrides();
      break;
    case 'reset-property':
      resetProperty(msg.property);
      break;
    case 'close':
      figma.closePlugin();
      break;
    default:
      break;
  }
};

async function handleSelectionInfo() {
  const selection = figma.currentPage.selection;
  
  if (selection.length === 0) {
    figma.ui.postMessage({
      type: 'selection-info',
      status: 'no-selection',
      message: 'Please select a component instance to analyze overrides.'
    });
    return;
  }
  
  if (selection.length > 1) {
    figma.ui.postMessage({
      type: 'selection-info',
      status: 'multiple-selection',
      message: 'Please select only one component instance.'
    });
    return;
  }
  
  const node = selection[0];
  
  // Check if the selected node is a component instance
  if (node.type !== 'INSTANCE') {
    figma.ui.postMessage({
      type: 'selection-info',
      status: 'not-instance',
      message: 'Please select a component instance. The selected item is not an instance.'
    });
    return;
  }
  
  // Get main component asynchronously
  const mainComponent = await node.getMainComponentAsync();
  
  // Send success message with node info
  figma.ui.postMessage({
    type: 'selection-info',
    status: 'valid-instance',
    message: `Selected: ${node.name} (Instance)`,
    nodeId: node.id,
    nodeName: node.name,
    mainComponentName: mainComponent?.name || 'Unknown'
  });
  
  // Automatically analyze overrides
  await analyzeOverridesForNode(node, mainComponent);
}

// Listen for selection changes
figma.on('selectionchange', () => {
  handleSelectionInfo();
});

async function analyzeOverrides() {
  const selection = figma.currentPage.selection;
  
  if (selection.length !== 1 || selection[0].type !== 'INSTANCE') {
    figma.ui.postMessage({
      type: 'overrides-result',
      overrides: [],
      error: 'Please select a single component instance'
    });
    return;
  }
  
  const instance = selection[0] as InstanceNode;
  const mainComponent = await instance.getMainComponentAsync();
  
  if (!mainComponent) {
    figma.ui.postMessage({
      type: 'overrides-result',
      overrides: [],
      error: 'Could not find main component'
    });
    return;
  }
  
  await analyzeOverridesForNode(instance, mainComponent);
}

async function analyzeOverridesForNode(instance: InstanceNode, mainComponent: ComponentNode | null) {
  if (!mainComponent) {
    figma.ui.postMessage({
      type: 'overrides-result',
      overrides: [],
      error: 'Could not find main component'
    });
    return;
  }
  
  const overrides = await compareProperties(instance, mainComponent);
  
  figma.ui.postMessage({
    type: 'overrides-result',
    overrides: overrides,
    error: null
  });
}

async function compareProperties(instance: InstanceNode, mainComponent: ComponentNode): Promise<Override[]> {
  const overrides: Override[] = [];
  
  // Compare fills
  if (JSON.stringify(instance.fills) !== JSON.stringify(mainComponent.fills)) {
    overrides.push({
      property: 'fills',
      instanceValue: instance.fills,
      mainValue: mainComponent.fills,
      displayInstanceValue: await formatFillsWithVariables(instance.fills as Paint[], instance),
      displayMainValue: await formatFillsWithVariables(mainComponent.fills as Paint[], mainComponent)
    });
  }
  
  // Compare strokes
  if (JSON.stringify(instance.strokes) !== JSON.stringify(mainComponent.strokes)) {
    overrides.push({
      property: 'strokes',
      instanceValue: instance.strokes,
      mainValue: mainComponent.strokes,
      displayInstanceValue: await formatFillsWithVariables(instance.strokes as Paint[], instance),
      displayMainValue: await formatFillsWithVariables(mainComponent.strokes as Paint[], mainComponent)
    });
  }
  
  // Compare corner radius
  if (instance.cornerRadius !== mainComponent.cornerRadius) {
    overrides.push({
      property: 'cornerRadius',
      instanceValue: instance.cornerRadius,
      mainValue: mainComponent.cornerRadius,
      displayInstanceValue: await formatSpacingWithVariables(instance, 'cornerRadius'),
      displayMainValue: await formatSpacingWithVariables(mainComponent, 'cornerRadius')
    });
  }
  
  // Compare opacity
  if (instance.opacity !== mainComponent.opacity) {
    overrides.push({
      property: 'opacity',
      instanceValue: instance.opacity,
      mainValue: mainComponent.opacity,
      displayInstanceValue: await formatOpacityWithVariables(instance),
      displayMainValue: await formatOpacityWithVariables(mainComponent)
    });
  }
  
  // Compare stroke weight
  if (instance.strokeWeight !== mainComponent.strokeWeight) {
    overrides.push({
      property: 'strokeWeight',
      instanceValue: instance.strokeWeight,
      mainValue: mainComponent.strokeWeight,
      displayInstanceValue: await formatSpacingWithVariables(instance, 'strokeWeight'),
      displayMainValue: await formatSpacingWithVariables(mainComponent, 'strokeWeight')
    });
  }
  
  // Compare auto layout properties
  if (instance.layoutMode === 'VERTICAL' || instance.layoutMode === 'HORIZONTAL') {
    if (instance.itemSpacing !== mainComponent.itemSpacing) {
      overrides.push({
        property: 'itemSpacing',
        instanceValue: instance.itemSpacing,
        mainValue: mainComponent.itemSpacing,
        displayInstanceValue: await formatSpacingWithVariables(instance, 'itemSpacing'),
        displayMainValue: await formatSpacingWithVariables(mainComponent, 'itemSpacing')
      });
    }
    
    // Smart padding detection - combine when possible
    const instancePadH = instance.paddingLeft === instance.paddingRight;
    const instancePadV = instance.paddingTop === instance.paddingBottom;
    const mainPadH = mainComponent.paddingLeft === mainComponent.paddingRight;
    const mainPadV = mainComponent.paddingTop === mainComponent.paddingBottom;
    
    // Check horizontal padding
    if (instance.paddingLeft !== mainComponent.paddingLeft || instance.paddingRight !== mainComponent.paddingRight) {
      if (instancePadH && mainPadH && instance.paddingLeft === instance.paddingRight && mainComponent.paddingLeft === mainComponent.paddingRight) {
        // Both have matching H padding - show as combined
        overrides.push({
          property: 'paddingH',
          instanceValue: instance.paddingLeft,
          mainValue: mainComponent.paddingLeft,
          displayInstanceValue: await formatSpacingWithVariables(instance, 'paddingLeft'),
          displayMainValue: await formatSpacingWithVariables(mainComponent, 'paddingLeft')
        });
      } else {
        // Show individual left/right
        if (instance.paddingLeft !== mainComponent.paddingLeft) {
          overrides.push({
            property: 'paddingLeft',
            instanceValue: instance.paddingLeft,
            mainValue: mainComponent.paddingLeft,
            displayInstanceValue: await formatSpacingWithVariables(instance, 'paddingLeft'),
            displayMainValue: await formatSpacingWithVariables(mainComponent, 'paddingLeft')
          });
        }
        if (instance.paddingRight !== mainComponent.paddingRight) {
          overrides.push({
            property: 'paddingRight',
            instanceValue: instance.paddingRight,
            mainValue: mainComponent.paddingRight,
            displayInstanceValue: await formatSpacingWithVariables(instance, 'paddingRight'),
            displayMainValue: await formatSpacingWithVariables(mainComponent, 'paddingRight')
          });
        }
      }
    }
    
    // Check vertical padding
    if (instance.paddingTop !== mainComponent.paddingTop || instance.paddingBottom !== mainComponent.paddingBottom) {
      if (instancePadV && mainPadV && instance.paddingTop === instance.paddingBottom && mainComponent.paddingTop === mainComponent.paddingBottom) {
        // Both have matching V padding - show as combined
        overrides.push({
          property: 'paddingV',
          instanceValue: instance.paddingTop,
          mainValue: mainComponent.paddingTop,
          displayInstanceValue: await formatSpacingWithVariables(instance, 'paddingTop'),
          displayMainValue: await formatSpacingWithVariables(mainComponent, 'paddingTop')
        });
      } else {
        // Show individual top/bottom
        if (instance.paddingTop !== mainComponent.paddingTop) {
          overrides.push({
            property: 'paddingTop',
            instanceValue: instance.paddingTop,
            mainValue: mainComponent.paddingTop,
            displayInstanceValue: await formatSpacingWithVariables(instance, 'paddingTop'),
            displayMainValue: await formatSpacingWithVariables(mainComponent, 'paddingTop')
          });
        }
        if (instance.paddingBottom !== mainComponent.paddingBottom) {
          overrides.push({
            property: 'paddingBottom',
            instanceValue: instance.paddingBottom,
            mainValue: mainComponent.paddingBottom,
            displayInstanceValue: await formatSpacingWithVariables(instance, 'paddingBottom'),
            displayMainValue: await formatSpacingWithVariables(mainComponent, 'paddingBottom')
          });
        }
      }
    }
  }
  
  // Compare width and height - focus on sizing modes, not pixel values
  if (hasSizingModeChange(instance, mainComponent, 'width')) {
    overrides.push({
      property: 'width',
      instanceValue: instance.width,
      mainValue: mainComponent.width,
      displayInstanceValue: await formatSizeWithSizingMode(instance, 'width'),
      displayMainValue: await formatSizeWithSizingMode(mainComponent, 'width')
    });
  }
  
  if (hasSizingModeChange(instance, mainComponent, 'height')) {
    overrides.push({
      property: 'height',
      instanceValue: instance.height,
      mainValue: mainComponent.height,
      displayInstanceValue: await formatSizeWithSizingMode(instance, 'height'),
      displayMainValue: await formatSizeWithSizingMode(mainComponent, 'height')
    });
  }
  
  // Compare auto layout alignment
  if ('layoutMode' in instance && instance.layoutMode !== 'NONE' && 'layoutMode' in mainComponent && mainComponent.layoutMode !== 'NONE') {
    // Primary axis alignment
    if (instance.primaryAxisAlignItems !== mainComponent.primaryAxisAlignItems) {
      overrides.push({
        property: 'primaryAxisAlignItems',
        instanceValue: instance.primaryAxisAlignItems,
        mainValue: mainComponent.primaryAxisAlignItems,
        displayInstanceValue: formatAlignment(instance.primaryAxisAlignItems),
        displayMainValue: formatAlignment(mainComponent.primaryAxisAlignItems)
      });
    }
    
    // Counter axis alignment
    if (instance.counterAxisAlignItems !== mainComponent.counterAxisAlignItems) {
      overrides.push({
        property: 'counterAxisAlignItems',
        instanceValue: instance.counterAxisAlignItems,
        mainValue: mainComponent.counterAxisAlignItems,
        displayInstanceValue: formatAlignment(instance.counterAxisAlignItems),
        displayMainValue: formatAlignment(mainComponent.counterAxisAlignItems)
      });
    }
  }
  
  // Compare rotation
  if (instance.rotation !== mainComponent.rotation) {
    overrides.push({
      property: 'rotation',
      instanceValue: instance.rotation,
      mainValue: mainComponent.rotation,
      displayInstanceValue: `${Math.round(instance.rotation * 180 / Math.PI)}°`,
      displayMainValue: `${Math.round(mainComponent.rotation * 180 / Math.PI)}°`
    });
  }
  
  // Compare effects (shadows, blur, etc.)
  if (JSON.stringify(instance.effects) !== JSON.stringify(mainComponent.effects)) {
    overrides.push({
      property: 'effects',
      instanceValue: instance.effects,
      mainValue: mainComponent.effects,
      displayInstanceValue: formatEffects(instance.effects as Effect[]),
      displayMainValue: formatEffects(mainComponent.effects as Effect[])
    });
  }
  
  // Compare text content and font properties for text nodes within the component
  await compareChildrenProperties(instance, mainComponent, overrides);
  
  return overrides;
}

function formatFills(fills: Paint[]): string {
  if (!fills || fills.length === 0) return 'None';
  
  return fills.map(fill => {
    if (fill.type === 'SOLID') {
      // Fallback to hex color (we'll add variable support in next iteration)
      const color = fill.color;
      const r = Math.round(color.r * 255).toString(16);
      const g = Math.round(color.g * 255).toString(16);
      const b = Math.round(color.b * 255).toString(16);
      return `#${r.length < 2 ? '0' + r : r}${g.length < 2 ? '0' + g : g}${b.length < 2 ? '0' + b : b}`;
    }
    return fill.type;
  }).join(', ');
}

function formatStrokes(strokes: Paint[]): string {
  if (!strokes || strokes.length === 0) return 'None';
  
  return strokes.map(stroke => {
    if (stroke.type === 'SOLID') {
      // Fallback to hex color (we'll add variable support in next iteration)
      const color = stroke.color;
      const r = Math.round(color.r * 255).toString(16);
      const g = Math.round(color.g * 255).toString(16);
      const b = Math.round(color.b * 255).toString(16);
      return `#${r.length < 2 ? '0' + r : r}${g.length < 2 ? '0' + g : g}${b.length < 2 ? '0' + b : b}`;
    }
    return stroke.type;
  }).join(', ');
}

async function compareChildrenProperties(instance: InstanceNode, mainComponent: ComponentNode, overrides: Override[]) {
  // Find all text nodes in both the instance and main component
  const instanceTextNodes = findTextNodes(instance);
  const mainTextNodes = findTextNodes(mainComponent);
  
  // Compare text nodes by their position/index
  for (let i = 0; i < Math.min(instanceTextNodes.length, mainTextNodes.length); i++) {
    const instanceText = instanceTextNodes[i];
    const mainText = mainTextNodes[i];
    
    // Compare text content
    if (instanceText.characters !== mainText.characters) {
      overrides.push({
        property: `text-content-${i}`,
        instanceValue: instanceText.characters,
        mainValue: mainText.characters,
        displayInstanceValue: `"${instanceText.characters.length > 30 ? instanceText.characters.substring(0, 30) + '...' : instanceText.characters}"`,
        displayMainValue: `"${mainText.characters.length > 30 ? mainText.characters.substring(0, 30) + '...' : mainText.characters}"`
      });
    }
    
    // Check for text style override first
    if (instanceText.textStyleId !== mainText.textStyleId) {
      overrides.push({
        property: `text-style-${i}`,
        instanceValue: instanceText.textStyleId,
        mainValue: mainText.textStyleId,
        displayInstanceValue: await formatTextStyleWithVariables(instanceText.textStyleId, instanceText),
        displayMainValue: await formatTextStyleWithVariables(mainText.textStyleId, mainText)
      });
    } else {
      // Only check individual properties if text style is the same
      
      // Compare font size
      if (instanceText.fontSize !== mainText.fontSize) {
        overrides.push({
          property: `font-size-${i}`,
          instanceValue: instanceText.fontSize,
          mainValue: mainText.fontSize,
          displayInstanceValue: await formatFontSizeWithVariables(instanceText),
          displayMainValue: await formatFontSizeWithVariables(mainText)
        });
      }
      
      // Compare font family
      const instanceFont = instanceText.fontName as FontName;
      const mainFont = mainText.fontName as FontName;
      if (instanceFont.family !== mainFont.family || instanceFont.style !== mainFont.style) {
        overrides.push({
          property: `font-family-${i}`,
          instanceValue: instanceText.fontName,
          mainValue: mainText.fontName,
          displayInstanceValue: `${instanceFont.family} ${instanceFont.style}`,
          displayMainValue: `${mainFont.family} ${mainFont.style}`
        });
      }
    }
    
    // Compare text fills (color)
    if (JSON.stringify(instanceText.fills) !== JSON.stringify(mainText.fills)) {
      overrides.push({
        property: `text-color-${i}`,
        instanceValue: instanceText.fills,
        mainValue: mainText.fills,
        displayInstanceValue: await formatFillsWithVariables(instanceText.fills as Paint[], instanceText),
        displayMainValue: await formatFillsWithVariables(mainText.fills as Paint[], mainText)
      });
    }
  }
}

function findTextNodes(node: SceneNode): TextNode[] {
  const textNodes: TextNode[] = [];
  
  if (node.type === 'TEXT') {
    textNodes.push(node as TextNode);
  } else if ('children' in node) {
    for (const child of node.children) {
      textNodes.push(...findTextNodes(child));
    }
  }
  
  return textNodes;
}

async function formatSpacing(node: any, property: string): Promise<string> {
  // Check if the property is bound to a variable
  if (node.boundVariables && node.boundVariables[property]) {
    try {
      const variable = await figma.variables.getVariableByIdAsync(node.boundVariables[property].id);
      if (variable) {
        return `${variable.name} (Variable)`;
      }
    } catch (e) {
      // Variable not found, fall back to pixel value
    }
  }
  
  // Fallback to pixel value
  return `${String(node[property])}px`;
}

function formatTextStyle(styleId: string): string {
  if (!styleId) return 'No Style';
  
  const textStyle = figma.getStyleById(styleId);
  if (textStyle && textStyle.type === 'TEXT') {
    return `${textStyle.name} (Text Style)`;
  }
  
  return 'Custom Style';
}

async function formatFillsWithVariables(fills: Paint[], node: any): Promise<string> {
  if (!fills || fills.length === 0) return 'None';
  
  const fillDescriptions: string[] = [];
  
  for (let i = 0; i < fills.length; i++) {
    const fill = fills[i];
    if (fill.type === 'SOLID') {
      let foundVariable = false;
      
      // Check if this fill is bound to a variable (for regular nodes)
      if (node.boundVariables?.fills && node.boundVariables.fills[i]?.type === 'VARIABLE_ALIAS') {
        try {
          const variable = await figma.variables.getVariableByIdAsync(node.boundVariables.fills[i].id);
          if (variable) {
            const color = fill.color;
            const r = Math.round(color.r * 255).toString(16);
            const g = Math.round(color.g * 255).toString(16);
            const b = Math.round(color.b * 255).toString(16);
            const hexColor = `#${r.length < 2 ? '0' + r : r}${g.length < 2 ? '0' + g : g}${b.length < 2 ? '0' + b : b}`;
            fillDescriptions.push(`${variable.name} (${hexColor})`);
            foundVariable = true;
          }
        } catch (e) {
          // Variable not found, continue
        }
      }
      
      // Check for text node fill variables (textRangeFills array)
      if (!foundVariable && node.type === 'TEXT' && node.boundVariables?.textRangeFills && node.boundVariables.textRangeFills.length > 0) {
        try {
          // For text nodes, check the first textRangeFills entry
          const textFillBinding = node.boundVariables.textRangeFills[0];
          if (textFillBinding && textFillBinding.length > i && textFillBinding[i]?.type === 'VARIABLE_ALIAS') {
            const variable = await figma.variables.getVariableByIdAsync(textFillBinding[i].id);
            if (variable) {
              const color = fill.color;
              const r = Math.round(color.r * 255).toString(16);
              const g = Math.round(color.g * 255).toString(16);
              const b = Math.round(color.b * 255).toString(16);
              const hexColor = `#${r.length < 2 ? '0' + r : r}${g.length < 2 ? '0' + g : g}${b.length < 2 ? '0' + b : b}`;
              fillDescriptions.push(`${variable.name} (${hexColor})`);
              foundVariable = true;
            }
          }
        } catch (e) {
          // Variable not found, continue
        }
      }
      
      if (!foundVariable) {
        // Fallback to hex color
        const color = fill.color;
        const r = Math.round(color.r * 255).toString(16);
        const g = Math.round(color.g * 255).toString(16);
        const b = Math.round(color.b * 255).toString(16);
        fillDescriptions.push(`#${r.length < 2 ? '0' + r : r}${g.length < 2 ? '0' + g : g}${b.length < 2 ? '0' + b : b}`);
      }
    } else {
      fillDescriptions.push(fill.type);
    }
  }
  
  return fillDescriptions.join(', ');
}

async function formatSpacingWithVariables(node: any, property: string): Promise<string> {
  // For corner radius, check individual corner variables if general one isn't bound
  if (property === 'cornerRadius') {
    // Check if general corner radius is bound
    if (node.boundVariables?.cornerRadius?.type === 'VARIABLE_ALIAS') {
      try {
        const variable = await figma.variables.getVariableByIdAsync(node.boundVariables.cornerRadius.id);
        if (variable) {
          return `${variable.name} (${String(node[property])}px)`;
        }
      } catch (e) {
        // Variable not found, continue to check individual corners
      }
    }
    
    // Check individual corner variables
    const cornerProps = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
    for (const cornerProp of cornerProps) {
      if (node.boundVariables?.[cornerProp]?.type === 'VARIABLE_ALIAS') {
        try {
          const variable = await figma.variables.getVariableByIdAsync(node.boundVariables[cornerProp].id);
          if (variable) {
            return `${variable.name} (${String(node[property])}px)`;
          }
        } catch (e) {
          // Continue checking other corners
        }
      }
    }
  } else {
    // Check if the property is bound to a variable
    if (node.boundVariables?.[property]?.type === 'VARIABLE_ALIAS') {
      try {
        const variable = await figma.variables.getVariableByIdAsync(node.boundVariables[property].id);
        if (variable) {
          return `${variable.name} (${String(node[property])}px)`;
        }
      } catch (e) {
        // Variable not found, fall back to pixel value
      }
    }
  }
  
  // Fallback to pixel value
  return `${String(node[property])}px`;
}

async function formatTextStyleWithVariables(styleId: string | symbol, textNode?: TextNode): Promise<string> {
  if (!styleId || styleId === figma.mixed) {
    // No style - show actual font properties
    if (textNode) {
      const font = textNode.fontName as FontName;
      return `${font.family} ${font.style}, ${String(textNode.fontSize)}px`;
    }
    return 'No Style';
  }
  
  try {
    const textStyle = await figma.getStyleByIdAsync(styleId as string);
    if (textStyle && textStyle.type === 'TEXT') {
      // Show style name with actual rendered values
      if (textNode) {
        const font = textNode.fontName as FontName;
        return `${textStyle.name} (${font.family} ${font.style}, ${String(textNode.fontSize)}px)`;
      }
      return `${textStyle.name} (Text Style)`;
    }
  } catch (e) {
    // Style not found
  }
  
  // Custom style - show actual font properties
  if (textNode) {
    const font = textNode.fontName as FontName;
    return `${font.family} ${font.style}, ${String(textNode.fontSize)}px`;
  }
  return 'Custom Style';
}

async function formatFontSizeWithVariables(textNode: TextNode): Promise<string> {
  // Check if font size is bound to a variable
  if (textNode.boundVariables?.fontSize?.type === 'VARIABLE_ALIAS') {
    try {
      const variable = await figma.variables.getVariableByIdAsync(textNode.boundVariables.fontSize.id);
      if (variable) {
        return `${variable.name} (${String(textNode.fontSize)}px)`;
      }
    } catch (e) {
      // Variable not found, fall back to pixel value
    }
  }
  
  // Fallback to pixel value
  return `${String(textNode.fontSize)}px`;
}

async function formatOpacityWithVariables(node: any): Promise<string> {
  // Check if opacity is bound to a variable
  if (node.boundVariables?.opacity?.type === 'VARIABLE_ALIAS') {
    try {
      const variable = await figma.variables.getVariableByIdAsync(node.boundVariables.opacity.id);
      if (variable) {
        return `${variable.name} (${Math.round(node.opacity * 100)}%)`;
      }
    } catch (e) {
      // Variable not found, fall back to percentage value
    }
  }
  
  // Fallback to percentage value
  return `${Math.round(node.opacity * 100)}%`;
}

async function formatSizeWithVariables(node: any, property: string): Promise<string> {
  // Check if the size property is bound to a variable
  if (node.boundVariables?.[property]?.type === 'VARIABLE_ALIAS') {
    try {
      const variable = await figma.variables.getVariableByIdAsync(node.boundVariables[property].id);
      if (variable) {
        return `${variable.name} (${Math.round(node[property])}px)`;
      }
    } catch (e) {
      // Variable not found, fall back to pixel value
    }
  }
  
  // Fallback to pixel value
  return `${Math.round(node[property])}px`;
}

async function formatSizeWithSizingMode(node: any, property: string): Promise<string> {
  const value = Math.round(node[property]);
  
  // First check if there's a variable
  let variableName = null;
  if (node.boundVariables?.[property]?.type === 'VARIABLE_ALIAS') {
    try {
      const variable = await figma.variables.getVariableByIdAsync(node.boundVariables[property].id);
      if (variable) {
        variableName = variable.name;
      }
    } catch (e) {
      // Variable not found
    }
  }
  
  // Determine sizing mode based on layout properties
  let sizingMode = 'Fixed'; // Default
  
  // Check if this is an auto layout node
  if ('layoutMode' in node && (node.layoutMode === 'VERTICAL' || node.layoutMode === 'HORIZONTAL')) {
    if (property === 'width') {
      // For width in auto layout
      if (node.layoutMode === 'HORIZONTAL') {
        // In horizontal layout, width depends on primaryAxisSizingMode
        sizingMode = node.primaryAxisSizingMode === 'AUTO' ? 'Hug' : 
                    node.primaryAxisSizingMode === 'FILL' ? 'Fill' : 'Fixed';
      } else {
        // In vertical layout, width depends on counterAxisSizingMode  
        sizingMode = node.counterAxisSizingMode === 'AUTO' ? 'Hug' :
                    node.counterAxisSizingMode === 'FILL' ? 'Fill' : 'Fixed';
      }
    } else if (property === 'height') {
      // For height in auto layout
      if (node.layoutMode === 'VERTICAL') {
        // In vertical layout, height depends on primaryAxisSizingMode
        sizingMode = node.primaryAxisSizingMode === 'AUTO' ? 'Hug' :
                    node.primaryAxisSizingMode === 'FILL' ? 'Fill' : 'Fixed';
      } else {
        // In horizontal layout, height depends on counterAxisSizingMode
        sizingMode = node.counterAxisSizingMode === 'AUTO' ? 'Hug' :
                    node.counterAxisSizingMode === 'FILL' ? 'Fill' : 'Fixed';
      }
    }
  }
  
  // Format the display value
  const baseValue = variableName ? `${variableName} (${value}px)` : `${value}px`;
  
  if (sizingMode === 'Fixed') {
    return `${baseValue} (Fixed)`;
  } else {
    return `${sizingMode} (${baseValue})`;
  }
}

function formatSizingMode(mode: any, axis: string): string {
  if (mode === 'FIXED') return 'Fixed';
  if (mode === 'AUTO') return axis === 'primary' ? 'Hug' : 'Hug';
  if (mode === 'FILL') return 'Fill';
  return String(mode);
}

function formatConstraints(constraints: any): string {
  if (!constraints) return 'None';
  
  const horizontal = constraints.horizontal || 'LEFT';
  const vertical = constraints.vertical || 'TOP';
  
  const hMap: any = {
    'LEFT': 'Left',
    'RIGHT': 'Right', 
    'CENTER': 'Center',
    'LEFT_RIGHT': 'Left & Right',
    'SCALE': 'Scale'
  };
  
  const vMap: any = {
    'TOP': 'Top',
    'BOTTOM': 'Bottom',
    'CENTER': 'Center', 
    'TOP_BOTTOM': 'Top & Bottom',
    'SCALE': 'Scale'
  };
  
  return `${hMap[horizontal] || horizontal}, ${vMap[vertical] || vertical}`;
}

function formatEffects(effects: Effect[]): string {
  if (!effects || effects.length === 0) return 'None';
  
  return effects.filter(effect => effect.visible !== false).map(effect => {
    switch (effect.type) {
      case 'DROP_SHADOW':
        return 'Drop Shadow';
      case 'INNER_SHADOW':
        return 'Inner Shadow';
      case 'LAYER_BLUR':
        return 'Layer Blur';
      case 'BACKGROUND_BLUR':
        return 'Background Blur';
      default:
        return effect.type;
    }
  }).join(', ') || 'None';
}

async function resetProperty(property: string) {
  const selection = figma.currentPage.selection;
  
  if (selection.length !== 1 || selection[0].type !== 'INSTANCE') {
    figma.ui.postMessage({
      type: 'reset-result',
      success: false,
      error: 'Please select a single component instance'
    });
    return;
  }
  
  const instance = selection[0] as InstanceNode;
  const mainComponent = await instance.getMainComponentAsync();
  
  if (!mainComponent) {
    figma.ui.postMessage({
      type: 'reset-result',
      success: false,
      error: 'Could not find main component'
    });
    return;
  }
  
  try {
    if (property === 'fills') {
      instance.fills = mainComponent.fills;
    } else if (property === 'strokes') {
      instance.strokes = mainComponent.strokes;
    } else if (property === 'cornerRadius') {
      instance.cornerRadius = mainComponent.cornerRadius;
    } else if (property === 'opacity') {
      instance.opacity = mainComponent.opacity;
    } else if (property === 'strokeWeight') {
      instance.strokeWeight = mainComponent.strokeWeight;
    } else if (property === 'itemSpacing') {
      instance.itemSpacing = mainComponent.itemSpacing;
    } else if (property === 'paddingH') {
      instance.paddingLeft = mainComponent.paddingLeft;
      instance.paddingRight = mainComponent.paddingRight;
    } else if (property === 'paddingV') {
      instance.paddingTop = mainComponent.paddingTop;
      instance.paddingBottom = mainComponent.paddingBottom;
    } else if (property === 'paddingLeft') {
      instance.paddingLeft = mainComponent.paddingLeft;
    } else if (property === 'paddingRight') {
      instance.paddingRight = mainComponent.paddingRight;
    } else if (property === 'paddingTop') {
      instance.paddingTop = mainComponent.paddingTop;
    } else if (property === 'paddingBottom') {
      instance.paddingBottom = mainComponent.paddingBottom;
    } else if (property === 'width') {
      // For width reset, copy sizing mode if it's auto layout
      if ('primaryAxisSizingMode' in instance && 'primaryAxisSizingMode' in mainComponent) {
        if (instance.layoutMode === 'HORIZONTAL') {
          instance.primaryAxisSizingMode = mainComponent.primaryAxisSizingMode;
        } else if (instance.layoutMode === 'VERTICAL') {
          instance.counterAxisSizingMode = mainComponent.counterAxisSizingMode;
        }
      }
      // Only set fixed width if sizing mode is FIXED
      if (shouldSetFixedSize(instance, mainComponent, 'width')) {
        instance.resize(mainComponent.width, instance.height);
      }
    } else if (property === 'height') {
      // For height reset, copy sizing mode if it's auto layout  
      if ('primaryAxisSizingMode' in instance && 'primaryAxisSizingMode' in mainComponent) {
        if (instance.layoutMode === 'VERTICAL') {
          instance.primaryAxisSizingMode = mainComponent.primaryAxisSizingMode;
        } else if (instance.layoutMode === 'HORIZONTAL') {
          instance.counterAxisSizingMode = mainComponent.counterAxisSizingMode;
        }
      }
      // Only set fixed height if sizing mode is FIXED
      if (shouldSetFixedSize(instance, mainComponent, 'height')) {
        instance.resize(instance.width, mainComponent.height);
      }
    } else if (property === 'primaryAxisSizingMode') {
      instance.primaryAxisSizingMode = mainComponent.primaryAxisSizingMode;
    } else if (property === 'counterAxisSizingMode') {
      instance.counterAxisSizingMode = mainComponent.counterAxisSizingMode;
    } else if (property === 'primaryAxisAlignItems') {
      instance.primaryAxisAlignItems = mainComponent.primaryAxisAlignItems;
    } else if (property === 'counterAxisAlignItems') {
      instance.counterAxisAlignItems = mainComponent.counterAxisAlignItems;
    } else if (property === 'rotation') {
      instance.rotation = mainComponent.rotation;
    } else if (property === 'effects') {
      instance.effects = mainComponent.effects;
    } else if (property.startsWith('text-content-')) {
      const index = parseInt(property.split('-')[2]);
      const instanceTextNodes = findTextNodes(instance);
      const mainTextNodes = findTextNodes(mainComponent);
      if (instanceTextNodes[index] && mainTextNodes[index]) {
        const textNode = instanceTextNodes[index];
        const mainTextNode = mainTextNodes[index];
        
        // Load the font first
        await figma.loadFontAsync(textNode.fontName as FontName);
        textNode.characters = mainTextNode.characters;
      }
    } else if (property.startsWith('font-size-')) {
      const index = parseInt(property.split('-')[2]);
      const instanceTextNodes = findTextNodes(instance);
      const mainTextNodes = findTextNodes(mainComponent);
      if (instanceTextNodes[index] && mainTextNodes[index]) {
        const textNode = instanceTextNodes[index];
        const mainTextNode = mainTextNodes[index];
        
        // Load the font first
        await figma.loadFontAsync(textNode.fontName as FontName);
        textNode.fontSize = mainTextNode.fontSize;
      }
    } else if (property.startsWith('font-family-')) {
      const index = parseInt(property.split('-')[2]);
      const instanceTextNodes = findTextNodes(instance);
      const mainTextNodes = findTextNodes(mainComponent);
      if (instanceTextNodes[index] && mainTextNodes[index]) {
        const textNode = instanceTextNodes[index];
        const mainTextNode = mainTextNodes[index];
        
        // Load both fonts
        await figma.loadFontAsync(textNode.fontName as FontName);
        await figma.loadFontAsync(mainTextNode.fontName as FontName);
        textNode.fontName = mainTextNode.fontName;
      }
    } else if (property.startsWith('text-color-')) {
      const index = parseInt(property.split('-')[2]);
      const instanceTextNodes = findTextNodes(instance);
      const mainTextNodes = findTextNodes(mainComponent);
      if (instanceTextNodes[index] && mainTextNodes[index]) {
        const textNode = instanceTextNodes[index];
        const mainTextNode = mainTextNodes[index];
        
        // Load the font first
        await figma.loadFontAsync(textNode.fontName as FontName);
        textNode.fills = mainTextNode.fills;
      }
    } else if (property.startsWith('text-style-')) {
      const index = parseInt(property.split('-')[2]);
      const instanceTextNodes = findTextNodes(instance);
      const mainTextNodes = findTextNodes(mainComponent);
      if (instanceTextNodes[index] && mainTextNodes[index]) {
        const textNode = instanceTextNodes[index];
        const mainTextNode = mainTextNodes[index];
        
        // Load the font first
        await figma.loadFontAsync(textNode.fontName as FontName);
        await textNode.setTextStyleIdAsync(mainTextNode.textStyleId as string);
      }
    }
    
    figma.ui.postMessage({
      type: 'reset-result',
      success: true,
      property: property
    });
    
    // Automatically refresh the analysis after reset
    await analyzeOverridesForNode(instance, mainComponent);
    
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    figma.ui.postMessage({
      type: 'reset-result',
      success: false,
      error: `Failed to reset ${property}: ${errorMessage}`
    });
  }
}

function shouldSetFixedSize(instance: InstanceNode, mainComponent: ComponentNode, property: 'width' | 'height'): boolean {
  // Only set fixed size if both main and instance should have fixed sizing
  if (property === 'width') {
    if (instance.layoutMode === 'HORIZONTAL') {
      return mainComponent.primaryAxisSizingMode === 'FIXED';
    } else if (instance.layoutMode === 'VERTICAL') {
      return mainComponent.counterAxisSizingMode === 'FIXED';
    }
  } else if (property === 'height') {
    if (instance.layoutMode === 'VERTICAL') {
      return mainComponent.primaryAxisSizingMode === 'FIXED';
    } else if (instance.layoutMode === 'HORIZONTAL') {
      return mainComponent.counterAxisSizingMode === 'FIXED';
    }
  }
  return true; // Default to setting size for non-auto-layout nodes
}

function formatAlignment(alignment: string): string {
  const alignmentMap: Record<string, string> = {
    'MIN': 'Start',
    'CENTER': 'Center', 
    'MAX': 'End',
    'SPACE_BETWEEN': 'Space Between'
  };
  
  return alignmentMap[alignment] || String(alignment);
}

function hasSizingModeChange(instance: InstanceNode, mainComponent: ComponentNode, property: 'width' | 'height'): boolean {
  // Get sizing modes for both instance and main component
  const instanceSizingMode = getSizingMode(instance, property);
  const mainSizingMode = getSizingMode(mainComponent, property);
  
  // If sizing modes are different, it's a change
  if (instanceSizingMode !== mainSizingMode) {
    return true;
  }
  
  // If both are FIXED, compare pixel values
  if (instanceSizingMode === 'FIXED' && mainSizingMode === 'FIXED') {
    return property === 'width' ? instance.width !== mainComponent.width : instance.height !== mainComponent.height;
  }
  
  // If both are HUG or both are FILL, pixel differences don't matter
  return false;
}

function getSizingMode(node: InstanceNode | ComponentNode, property: 'width' | 'height'): 'FIXED' | 'HUG' | 'FILL' {
  // Check if this is an auto layout node
  if ('layoutMode' in node && (node.layoutMode === 'VERTICAL' || node.layoutMode === 'HORIZONTAL')) {
    if (property === 'width') {
      if (node.layoutMode === 'HORIZONTAL') {
        // In horizontal layout, width depends on primaryAxisSizingMode
        return node.primaryAxisSizingMode === 'AUTO' ? 'HUG' : 
               node.primaryAxisSizingMode === 'FILL' ? 'FILL' : 'FIXED';
      } else {
        // In vertical layout, width depends on counterAxisSizingMode  
        return node.counterAxisSizingMode === 'AUTO' ? 'HUG' :
               node.counterAxisSizingMode === 'FILL' ? 'FILL' : 'FIXED';
      }
    } else if (property === 'height') {
      if (node.layoutMode === 'VERTICAL') {
        // In vertical layout, height depends on primaryAxisSizingMode
        return node.primaryAxisSizingMode === 'AUTO' ? 'HUG' :
               node.primaryAxisSizingMode === 'FILL' ? 'FILL' : 'FIXED';
      } else {
        // In horizontal layout, height depends on counterAxisSizingMode
        return node.counterAxisSizingMode === 'AUTO' ? 'HUG' :
               node.counterAxisSizingMode === 'FILL' ? 'FILL' : 'FIXED';
      }
    }
  }
  
  // Default to FIXED for non-auto-layout nodes
  return 'FIXED';
}
