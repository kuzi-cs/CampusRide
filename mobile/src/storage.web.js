export const getItemAsync = async (key) => {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
};

export const setItemAsync = async (key, value) => {
  try { window.localStorage.setItem(key, value); } catch (e) {}
};

export const deleteItemAsync = async (key) => {
  try { window.localStorage.removeItem(key); } catch (e) {}
};