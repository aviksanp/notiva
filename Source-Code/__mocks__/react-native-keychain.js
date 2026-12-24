/**
 * Jest manual mock for react-native-keychain.
 *
 * @format
 */

let store = null;

export const setGenericPassword = jest.fn(async (username, password) => {
  store = { username, password };
  return true;
});

export const getGenericPassword = jest.fn(async () => store);

export const resetGenericPassword = jest.fn(async () => {
  store = null;
  return true;
});
