import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const pagesWorkflow = read('../.github/workflows/pages.yml');
const archivedSync = read('../docs/archive/sync-qa-production.yml');
const productionBuildVerifier = read('../scripts/verify-production-build.mjs');
const productionDeployVerifier = read('../scripts/verify-production-deployment.mjs');
const productionStamp = read('../scripts/stamp-production-build.mjs');
const levelSelectBuildVerifier = read('../scripts/verify-prelaunch-level-select.mjs');
const designLabBuildVerifier = read('../scripts/verify-design-lab-build.mjs');
const constructionLabBuildVerifier = read('../scripts/verify-construction-lab-build.mjs');

describe('production-only release pipeline', () => {
  it('tests, typechecks, builds, and deploys the exact main revision without consulting QA', () => {
    expect(pagesWorkflow).toContain("if: github.ref == 'refs/heads/main'");
    expect(pagesWorkflow).toContain('ref: ${{ github.sha }}');
    expect(pagesWorkflow).toContain('npm ci');
    expect(pagesWorkflow).toContain('npm test');
    expect(pagesWorkflow).toContain('npm run typecheck');
    expect(pagesWorkflow).toContain('npm run build -- --base=/arrow-adventure/');
    expect(pagesWorkflow).toContain("VITE_ENABLE_PRELAUNCH_LEVEL_SELECT: 'false'");
    expect(pagesWorkflow).toContain("VITE_ENABLE_PRELAUNCH_LEVEL_SELECT: 'true'");
    expect(pagesWorkflow.match(/VITE_ENABLE_DESIGN_LAB:/g)?.length).toBeGreaterThanOrEqual(4);
    expect(pagesWorkflow).toContain("VITE_ENABLE_DESIGN_LAB: 'true'");
    expect(pagesWorkflow).toContain("VITE_ENABLE_DESIGN_LAB: 'false'");
    expect(pagesWorkflow).toContain("VITE_ENABLE_CONSTRUCTION_LAB: 'false'");
    expect(pagesWorkflow).toContain("VITE_ENABLE_CONSTRUCTION_LAB: 'true'");
    expect(pagesWorkflow).toMatch(/name: Build with labs requested[\s\S]*?env:\s+VITE_ENABLE_PRELAUNCH_LEVEL_SELECT: 'false'\s+VITE_ENABLE_MECHANICS_LAB: 'true'\s+VITE_ENABLE_DESIGN_LAB: 'true'/);
    expect(pagesWorkflow).toContain('verify-design-lab-build.mjs dist-labs-without-selector disabled');
    expect(pagesWorkflow).toContain('verify-design-lab-build.mjs dist enabled');
    expect(pagesWorkflow).toContain('verify-design-lab-build.mjs dist-prelaunch-disabled disabled');
    expect(pagesWorkflow).toContain('verify-construction-lab-build.mjs dist-prelaunch-disabled disabled');
    expect(pagesWorkflow).toContain('verify-construction-lab-build.mjs dist enabled');
    expect(pagesWorkflow).toContain('dist-selector-without-construction-lab');
    expect(pagesWorkflow).toContain('verify-prelaunch-level-select.mjs dist-prelaunch-disabled disabled');
    expect(pagesWorkflow).toContain('verify-prelaunch-level-select.mjs dist enabled');
    expect(levelSelectBuildVerifier).toContain('Public-launch build');
    expect(pagesWorkflow).toContain('scripts/verify-production-build.mjs');
    expect(pagesWorkflow).toContain('scripts/stamp-production-build.mjs');
    expect(pagesWorkflow).toContain('actions/checkout@v7');
    expect(pagesWorkflow).toContain('actions/setup-node@v7');
    expect(pagesWorkflow).toContain('actions/configure-pages@v6');
    expect(pagesWorkflow).toContain('actions/upload-pages-artifact@v5.0.0');
    expect(pagesWorkflow).toContain('actions/deploy-pages@v5.0.1');
    expect(pagesWorkflow).toContain('node-version: 22');
    expect(pagesWorkflow).not.toMatch(/actions\/(?:checkout|setup-node)@v4|actions\/configure-pages@v5|actions\/upload-pages-artifact@v3|actions\/deploy-pages@v4/);
    expect(pagesWorkflow).toContain('scripts/verify-production-deployment.mjs');
    expect(pagesWorkflow).not.toContain('arrow-adventure-qa');
    expect(pagesWorkflow).not.toContain('qa-deployment.json');
    expect(pagesWorkflow).not.toContain('QA_WORKFLOW');
  });

  it('keeps the old synchronizer only as inactive historical source', () => {
    expect(existsSync(fileURLToPath(new URL('../.github/workflows/sync-qa-production.yml', import.meta.url)))).toBe(false);
    expect(archivedSync).toContain("cron: '*/15 * * * *'");
    expect(archivedSync).toContain('round-10/five-level-foundation');
  });

  it('stamps production metadata without any QA deployment dependency', () => {
    expect(productionStamp).toContain("environment: 'production'");
    expect(productionStamp).toContain('sourceCommit');
    expect(productionStamp).toContain('productionWorkflowRun');
    expect(productionStamp).not.toContain('qaWorkflowRun');
    expect(productionDeployVerifier).toContain('matchesExpectedRecord(candidate)');
    expect(productionDeployVerifier).toContain("!('qaWorkflowRun' in record)");
    expect(productionDeployVerifier).toContain("metadataUrl.searchParams.set('verifyAttempt'");
    expect(productionDeployVerifier).toContain("cache: 'no-store'");
    expect(productionDeployVerifier).toContain('attempt < 20');
    expect(productionDeployVerifier).toContain('site.webmanifest');
  });

  it('checks production base paths, manifest assets, and excludes developer interfaces and prototypes', () => {
    for (const check of ['/arrow-adventure/', 'prototype-round12-heart', 'prototype-square-true-7', 'prototypeReview-', 'qaPanel-']) {
      expect(productionBuildVerifier).toContain(check);
    }
    expect(productionBuildVerifier).toContain('site.webmanifest');
    expect(productionBuildVerifier).toContain('qaModulesExcluded: true');
  });

  it('keeps Design Lab behind its own prelaunch flag and excludes all six entries from disabled builds',()=>{
    expect(designLabBuildVerifier).toContain('design-nested-tangle-001');
    expect(designLabBuildVerifier).toContain('design-ultimate-knot-001');
    expect(designLabBuildVerifier).toContain("content.includes('data-action=\"design-lab\"')");
  });

  it('keeps Construction Lab independently flag-gated and out of public-launch builds', () => {
    expect(constructionLabBuildVerifier).toContain('construction-compact-tangle');
    expect(constructionLabBuildVerifier).toContain('construction-large-tangle');
    expect(constructionLabBuildVerifier).toContain('data-action="construction-lab"');
    expect(pagesWorkflow).toContain('verify-construction-lab-build.mjs dist-labs-without-selector disabled');
  });
});
