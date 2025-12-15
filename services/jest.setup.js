// Jest setup file
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key';

// Mock environment variables
jest.mock('dotenv', () => ({
  config: () => ({}),
}));

// Mock logger
jest.mock('@extrahand/shared', () => {
  const actual = jest.requireActual('@extrahand/shared');
  return {
    ...actual,
    logger: {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    },
  };
});