/**
 * Jest manual mock for @react-native-firebase/messaging.
 *
 * @format
 */

const mockRequestPermission = jest.fn(async () => 1);
const mockGetToken = jest.fn(async () => 'mock-fcm-token');
const mockOnTokenRefresh = jest.fn(() => jest.fn());

function messaging() {
  return {
    requestPermission: mockRequestPermission,
    getToken: mockGetToken,
    onTokenRefresh: mockOnTokenRefresh,
  };
}

messaging.AuthorizationStatus = {
  NOT_DETERMINED: -1,
  DENIED: 0,
  AUTHORIZED: 1,
  PROVISIONAL: 2,
};

export default messaging;
