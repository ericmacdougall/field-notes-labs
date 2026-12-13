// Run the very same contract checks against intentionally incomplete sketches.
process.env.EDI_LAB_BEFORE = '1';
await import('./contract.test.ts');
