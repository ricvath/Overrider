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
  
  const overrides = compareProperties(instance, mainComponent);
  
  figma.ui.postMessage({
    type: 'overrides-result',
    overrides: overrides,
    error: null
  });
}

function compareProperties(instance: InstanceNode, mainComponent: ComponentNode): Override[] {
  const overrides: Override[] = [];
  
  // Compare fills
  if (JSON.stringify(instance.fills) !== JSON.stringify(mainComponent.fills)) {
    overrides.push({
      property: 'fills',
      instanceValue: instance.fills,
      mainValue: mainComponent.fills,
      displayInstanceValue: formatFills(instance.fills as Paint[]),
      displayMainValue: formatFills(mainComponent.fills as Paint[])
    });
  }
  
  // Compare strokes
  if (JSON.stringify(instance.strokes) !== JSON.stringify(mainComponent.strokes)) {
    overrides.push({
      property: 'strokes',
      instanceValue: instance.strokes,
      mainValue: mainComponent.strokes,
      displayInstanceValue: formatStrokes(instance.strokes as Paint[]),
      displayMainValue: formatStrokes(mainComponent.strokes as Paint[])
    });
  }
  
  // Compare corner radius
  if (instance.cornerRadius !== mainComponent.cornerRadius) {
    overrides.push({
      property: 'cornerRadius',
      instanceValue: instance.cornerRadius,
      mainValue: mainComponent.cornerRadius,
      displayInstanceValue: `${String(instance.cornerRadius)}px`,
      displayMainValue: `${String(mainComponent.cornerRadius)}px`
    });
  }
  
  // Compare opacity
  if (instance.opacity !== mainComponent.opacity) {
    overrides.push({
      property: 'opacity',
      instanceValue: instance.opacity,
      mainValue: mainComponent.opacity,
      displayInstanceValue: `${Math.round(instance.opacity * 100)}%`,
      displayMainValue: `${Math.round(mainComponent.opacity * 100)}%`
    });
  }
  
  // Compare stroke weight
  if (instance.strokeWeight !== mainComponent.strokeWeight) {
    overrides.push({
      property: 'strokeWeight',
      instanceValue: instance.strokeWeight,
      mainValue: mainComponent.strokeWeight,
      displayInstanceValue: `${String(instance.strokeWeight)}px`,
      displayMainValue: `${String(mainComponent.strokeWeight)}px`
    });
  }
  
  // Compare auto layout properties
  if (instance.layoutMode === 'VERTICAL' || instance.layoutMode === 'HORIZONTAL') {
    if (instance.itemSpacing !== mainComponent.itemSpacing) {
      overrides.push({
        property: 'itemSpacing',
        instanceValue: instance.itemSpacing,
        mainValue: mainComponent.itemSpacing,
        displayInstanceValue: `${String(instance.itemSpacing)}px`,
        displayMainValue: `${String(mainComponent.itemSpacing)}px`
      });
    }
    
    if (instance.paddingTop !== mainComponent.paddingTop) {
      overrides.push({
        property: 'paddingTop',
        instanceValue: instance.paddingTop,
        mainValue: mainComponent.paddingTop,
        displayInstanceValue: `${String(instance.paddingTop)}px`,
        displayMainValue: `${String(mainComponent.paddingTop)}px`
      });
    }
    
    if (instance.paddingRight !== mainComponent.paddingRight) {
      overrides.push({
        property: 'paddingRight',
        instanceValue: instance.paddingRight,
        mainValue: mainComponent.paddingRight,
        displayInstanceValue: `${String(instance.paddingRight)}px`,
        displayMainValue: `${String(mainComponent.paddingRight)}px`
      });
    }
    
    if (instance.paddingBottom !== mainComponent.paddingBottom) {
      overrides.push({
        property: 'paddingBottom',
        instanceValue: instance.paddingBottom,
        mainValue: mainComponent.paddingBottom,
        displayInstanceValue: `${String(instance.paddingBottom)}px`,
        displayMainValue: `${String(mainComponent.paddingBottom)}px`
      });
    }
    
    if (instance.paddingLeft !== mainComponent.paddingLeft) {
      overrides.push({
        property: 'paddingLeft',
        instanceValue: instance.paddingLeft,
        mainValue: mainComponent.paddingLeft,
        displayInstanceValue: `${String(instance.paddingLeft)}px`,
        displayMainValue: `${String(mainComponent.paddingLeft)}px`
      });
    }
  }
  
  // Compare text content and font properties for text nodes within the component
  compareChildrenProperties(instance, mainComponent, overrides);
  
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

function compareChildrenProperties(instance: InstanceNode, mainComponent: ComponentNode, overrides: Override[]) {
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
        displayInstanceValue: instanceText.textStyleId ? 'Custom Style' : 'No Style',
        displayMainValue: mainText.textStyleId ? 'Default Style' : 'No Style'
      });
    } else {
      // Only check individual properties if text style is the same
      
      // Compare font size
      if (instanceText.fontSize !== mainText.fontSize) {
        overrides.push({
          property: `font-size-${i}`,
          instanceValue: instanceText.fontSize,
          mainValue: mainText.fontSize,
          displayInstanceValue: `${String(instanceText.fontSize)}px`,
          displayMainValue: `${String(mainText.fontSize)}px`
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
        displayInstanceValue: formatFills(instanceText.fills as Paint[]),
        displayMainValue: formatFills(mainText.fills as Paint[])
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

function formatFontSize(textNode: TextNode): string {
  // Check if font size is bound to a variable
  if (textNode.boundVariables && textNode.boundVariables.fontSize) {
    const variable = figma.variables.getVariableById(textNode.boundVariables.fontSize.id);
    if (variable) {
      return `${variable.name} (Variable)`;
    }
  }
  
  // Fallback to pixel value
  return `${String(textNode.fontSize)}px`;
}
