# Selective Instance Override Manager**

This Figma plugin gives users precise control over component instance overrides by allowing them to:

- **Detect and List Overrides:**  
  The plugin analyzes any selected component instance and compares it to its main component, automatically identifying and listing all properties that have been changed (overridden) from the default values—such as border radius, fill color, text content, etc.

- **Display a Clear Overview:**  
  All detected overrides are shown in a user-friendly UI, with each differing property displayed in a list. Each list entry includes details of the current value (override) and the original/main component’s value.

- **Selective Reset – Targeted Undo:**  
  Users can selectively “reset” (restore) individual properties back to the values defined in the main component. For instance, a user could reset just the border radius, or only the fill color, while keeping other customizations in place.

- **Batch Actions:**  
  Users may also “reset all” with a single click (already possible as a right click action in Figma), or selectively check off multiple overrides for restoration in one action (main purpose of this plugin).

- **Live Preview (Optional):**  
  As properties are reset via the plugin, the changes are reflected instantly in the design, allowing interactive visual feedback.


# User Interaction Flow

1. **Select a Component Instance:**  
   The designer selects a component instance on the canvas.

2. **Open the Plugin:**  
   They open “Selective Instance Override Manager” from the plugins menu.
   They can also do it the other way around. They need to select the instance of a component. If the user selects nothing, or an item that's not an instance, or it's the main component, the window tells the user (helper info) to pick an instance.

3. **Review Overrides:**  
   The plugin will display three columns (Property, Main, Instance) and lists all properties that have been changed from the main component, e.g.,  
   - Fill Color: #00FF00 (original) → #FF0000 (overridden) [Reset]
   - Border Radius:  8px (original) → 16px (overridden) [Reset]
   - Text: “Default Label” (original) → “Button” (overridden)[Reset]

4. **Selective Restoration:**  
   The user clicks [Reset] next to “Border Radius”—only that property returns to the default value.  
   They could also check multiple fields and hit “Reset Selected” for batch actions via a checkbox selection when hovering over the Property name show the checkbox. When a checkbox is selected, show [Reset selected] button on a global level.
   Global [Reset all] button, resets everything.


5. **Keep What You Want:**  
   All other customizations made to the instance remain untouched, offering flexibility and control far beyond Figma’s built-in “reset all overrides” functionality.
   Focus on direct properties, don't deal with nested components at this stage. That's a future problem.

**Benefits:**  
- Makes maintaining design consistency easier without losing all your local tweaks.
- Saves time for designers working with large or highly customized component libraries.
- Fills a current UI gap in Figma’s native capabilities.

Absolutely! Here’s a **step-by-step, milestone-based approach** to building the Selective Instance Override Manager Figma plugin, focused on practical learning by doing with Claude Code or similar LLM coding tools.

# Milestones

### **Milestone 1: Instance Selection & Detection**
- **Goal:** Programmatically detect when a user selects a component instance and access node data.
- **Tasks:**
  - Code logic to listen for selection changes.
  - Retrieve data (properties, overrides) from the selected node.
  - Identify if the selection is a component instance.
  - Learn: Figma node types, how to inspect properties, detecting selection context.

### **Milestone 2: Detect & List Overrides**
- **Goal:** Compare a selected instance to its main component and list all overridden properties.
- **Tasks:**
  - Find the link between the instance and its main component.
  - Compare relevant properties (fills, strokes, text, radii etc.)—build a comparison function.
  - For each override, store: property name, value on instance (override), value on main component.
  - Display this as a list in the plugin UI.
  - Learn: Node property inspection, object diffing, data structuring for UI.

### **Milestone 3: Plugin UI – Actionable List**
- **Goal:** Create an interactive UI listing all overrides, showing both override and original values, with individual Reset buttons.
- **Tasks:**
  - Build a list in the sidebar, each row showing property name, current (overridden) value, original value, and a [Reset] button.
  - Practice dynamic rendering with vanilla JS, React, or desired UI framework.
  - Learn: UI component creation, event binding, sending messages between UI and main plugin code.

### **Milestone 4: Selective Reset Implementation**
- **Goal:** Reset individual overridden properties back to main component values upon user interaction.
- **Tasks:**
  - Wire up an event for [Reset] buttons.
  - Update only the selected property in the instance, not others.
  - Validate changes are reflected without affecting other customizations.
  - Learn: Using the Figma API to modify node properties programmatically.

### **Milestone 5: Batch Actions (Multi-Reset & Reset All)**
- **Goal:** Enable batch operations for resetting multiple or all overrides at once.
- **Tasks:**
  - Add checkboxes beside each override.
  - Implement "Reset Selected" and "Reset All" actions.
  - Make sure UI and backend logic are in sync.
  - Learn: Batch processing, UI logic for selection states, feedback/confirmation.

### **Milestone 6: Live Preview Handling (Optional, Advanced)**
- **Goal:** Reflect changes in real-time as users interact with reset controls.
- **Tasks:**
  - Update the Figma instance as soon as a reset action is triggered.
  - Optionally, provide undo/redo support for live changes (if time/interest).
  - Learn: Event-driven updates, user experience fine-tuning.

### **Milestone 7: Polish & Documentation**
- **Goal:** UX refinement, robust error handling, and packaging.
- **Tasks:**
  - Error-check when no instance or wrong selection is chosen.
  - Add usage tips and simple onboarding directly in the plugin.
  - Prepare for public use—update manifest, icons, description.
  - Write brief usage docs and a README.
  - Write all the differences into a Dev-mode note attached to the Instance, so it's obvious to engineers what's different from the Main (original) component.

  