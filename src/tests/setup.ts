/**
 * Test setup file
 * Runs before all tests
 */

// Load environment variables for tests
import dotenv from 'dotenv';
dotenv.config();

// Set test environment flag
process.env.NODE_ENV = 'test';
