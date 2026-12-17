/* ui-icons.js — единый набор контурных значков (24x24, stroke 1.75px)
   для навигации и действий интерфейса в стиле «Тяжесть тишины». */

window.UI_ICONS = {
  // 6 вкладок нижней навигации (согласовано с docs/assets/selected-design.png)
  'nav-grey': '<path d="M5 14.5C4.5 11.2 7.2 7.8 11.4 7C15.8 6.2 19.6 8.2 20 12.2C20.4 15.8 17.5 17.8 12.6 17.8C7.8 17.8 5.4 16.9 5 14.5Z"/>',
  'nav-fight': '<path d="M14.5 17.5L3 6V3H6L17.5 14.5"/><path d="M13 19L19 13"/><path d="M16 16L20 20"/><path d="M19 21L21 19"/><path d="M14.5 6.5L18 3H21V6L17.5 9.5"/><path d="M5 14L9 18"/><path d="M7 17L4 20"/><path d="M3 19L5 21"/>',
  'nav-sheet': '<path d="M6 3.5H15.5L19 7V20.5H6V3.5Z"/><path d="M15 3.5V7.5H19"/><path d="M9 11.5H16"/><path d="M9 14.8H16"/><path d="M9 18H13.5"/>',
  'nav-gear': '<path d="M4 9.5H20V19.5H4V9.5Z"/><path d="M3.5 9.5L5.5 5.5H18.5L20.5 9.5"/><path d="M10 9.5V13.5H14V9.5"/><path d="M10 13.5H14"/>',
  'nav-path': '<path d="M7 19.5C12.5 19.5 16.5 17.5 16.5 14.8C16.5 12 8.5 11.5 8.5 8.5C8.5 6 12 4.5 17 4.5"/>',
  'nav-word': '<path d="M12 4.5C7.3 4.5 3.8 7.5 3.8 11.4C3.8 13.4 4.8 15.2 6.4 16.4L5.4 19.8L9.1 18.2C10 18.4 11 18.5 12 18.5C16.7 18.5 20.2 15.5 20.2 11.4C20.2 7.5 16.7 4.5 12 4.5Z"/>',

  // Пресс-папье «Придавить камнем» / «Серый держит»
  'stone-pin': '<path d="M4.5 15.5C4 12.2 6.8 8.6 11.4 7.7C15.9 6.8 19.7 8.9 20 13.1C20.2 16.4 17.4 18.3 12.4 18.3C7.4 18.3 4.9 17.4 4.5 15.5Z"/><path d="M9.2 16.2L15.4 11.4"/>',

  // Бой и инвентарь
  'dice': '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1" fill="currentColor" stroke="none"/>',
  'shield': '<path d="M12 3.5L19 6.5V12C19 16.3 16 19.4 12 20.8C8 19.4 5 16.3 5 12V6.5L12 3.5Z"/>',
  'mace': '<path d="M5 19L13.5 10.5"/><circle cx="16.5" cy="7.5" r="3.5"/><path d="M16.5 2.5V4"/><path d="M21.5 7.5H20"/><path d="M19.8 4.2L18.8 5.2"/>',
  'fist': '<path d="M6.5 11.5V8.5C6.5 7.7 7.2 7 8 7C8.8 7 9.5 7.7 9.5 8.5V10"/><path d="M9.5 9V7.5C9.5 6.7 10.2 6 11 6C11.8 6 12.5 6.7 12.5 7.5V9.5"/><path d="M12.5 8.5V7.5C12.5 6.7 13.2 6 14 6C14.8 6 15.5 6.7 15.5 7.5V10"/><path d="M15.5 9.5V8.5C15.5 7.7 16.2 7 17 7C17.8 7 18.5 7.7 18.5 8.5V14C18.5 17.3 15.8 19.5 12.5 19.5C9.2 19.5 6.5 17.2 6.5 14V11.5Z"/>',
  'throw': '<path d="M4.5 16.5C8 10.5 13 7.5 19 7.5"/><path d="M15.5 4.5L19.5 7.5L15.5 10.5"/><circle cx="6.5" cy="17.5" r="2"/>',
  'knife': '<path d="M5 19L11 13"/><path d="M11 13L18.5 5.5C19.5 6.5 19.5 9 17.5 11L13 15.5L11 13Z"/>',
  'helm': '<path d="M5.5 13.5V11C5.5 7.4 8.4 4.5 12 4.5C15.6 4.5 18.5 7.4 18.5 11V13.5"/><path d="M4.5 13.5H19.5V16C19.5 17.5 16.5 19 12 19C7.5 19 4.5 17.5 4.5 16V13.5Z"/><path d="M12 13.5V19"/>',
  'armor': '<path d="M7.5 4.5L4.5 7.5L6.5 11.5V19.5H17.5V11.5L19.5 7.5L16.5 4.5L14 6.5H10L7.5 4.5Z"/>',
  'supplies': '<path d="M9 4.5H15"/><path d="M10 4.5V8L6.5 12.5V18.5C6.5 19.3 7.2 20 8 20H16C16.8 20 17.5 19.3 17.5 18.5V12.5L14 8V4.5"/>',
  'skull': '<path d="M6 12C6 8.2 8.7 5 12 5C15.3 5 18 8.2 18 12C18 14.3 16.8 15.8 15.5 16.6V19H8.5V16.6C7.2 15.8 6 14.3 6 12Z"/><circle cx="9.8" cy="12" r="1.2"/><circle cx="14.2" cy="12" r="1.2"/><path d="M10.8 19V17.2"/><path d="M13.2 19V17.2"/>',

  // Интерфейсные действия
  'plus': '<path d="M12 5V19"/><path d="M5 12H19"/>',
  'minus': '<path d="M5 12H19"/>',
  'edit': '<path d="M4.5 19.5L8.2 18.5L18.4 8.3C19.1 7.6 19.1 6.4 18.4 5.7L18.3 5.6C17.6 4.9 16.4 4.9 15.7 5.6L5.5 15.8L4.5 19.5Z"/>',
  'trash': '<path d="M4.5 7H19.5"/><path d="M9 7V4.8H15V7"/><path d="M6.8 7L7.6 19.2H16.4L17.2 7"/><path d="M10 11V16"/><path d="M14 11V16"/>',
  'check': '<path d="M5 12.5L9.5 17L19 7.5"/>',
  'x': '<path d="M6 6L18 18"/><path d="M18 6L6 18"/>',
  'chevron-down': '<path d="M6 9L12 15L18 9"/>',
  'arrow-right': '<path d="M5 12H19"/><path d="M13 6L19 12L13 18"/>',
  'pdf': '<path d="M6 3.5H14.5L18.5 7.5V20.5H6V3.5Z"/><path d="M14 3.5V8H18.5"/><path d="M9.5 14H14.5"/><path d="M12 11.5V17.5"/><path d="M9.8 15.3L12 17.5L14.2 15.3"/>',
  'download': '<path d="M12 4.5V15"/><path d="M7.5 10.5L12 15L16.5 10.5"/><path d="M5 19H19"/>',
  'upload': '<path d="M12 15.5V5"/><path d="M7.5 9.5L12 5L16.5 9.5"/><path d="M5 19H19"/>',
  'bookmark': '<path d="M6.5 4.5H17.5V20L12 16.2L6.5 20V4.5Z"/>',
  'undo': '<path d="M8 7L4 11L8 15"/><path d="M4.5 11H14C17 11 19 13 19 15.5C19 17.8 17.2 19.5 14.5 19.5H11"/>',
  'alert': '<path d="M12 4L20.5 19H3.5L12 4Z"/><path d="M12 10V13.8"/><circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none"/>',
  'mic': '<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M6 11.5C6 14.8 8.7 17.5 12 17.5C15.3 17.5 18 14.8 18 11.5"/><path d="M12 17.5V20.5"/><path d="M8.5 20.5H15.5"/>',
  'stop': '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  'image': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.5" cy="9.5" r="1.4" fill="currentColor" stroke="none"/><path d="M20 15.5L15.2 10.7L9.5 16.4L7.2 14.1L4 17.3"/>',
  'share': '<circle cx="17.5" cy="6" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="M8.8 10.8L15.2 7.2"/><path d="M8.8 13.2L15.2 16.8"/>',
  'fish': '<path d="M3.5 12C6.5 7.5 12.5 6.5 17 12C12.5 17.5 6.5 16.5 3.5 12Z"/><path d="M16.5 12L20.5 8.2V15.8L16.5 12Z"/><circle cx="8.2" cy="11.2" r="1" fill="currentColor" stroke="none"/>',
};
