#!/usr/bin/env node

/**
 * Package Update and Report Script
 * Checks outdated/vulnerable packages in the current pnpm project, applies
 * safe patch updates, validates with TypeScript, and writes a Markdown report.
 * Self-contained - no dependency on any other file in this skill or the
 * target project. Run with the target project as the working directory.
 */

import { execSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

function createTimestamp() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const monthName = now.toLocaleString('en', { month: 'long' }).toLowerCase();
  const day = String(now.getDate()).padStart(2, '0');
  const hour = String(now.getHours()).padStart(2, '0');
  const minute = String(now.getMinutes()).padStart(2, '0');
  const second = String(now.getSeconds()).padStart(2, '0');

  return {
    short: `${year}-${month}-${day}-${hour}${minute}`,
    formatted: `${month}/${day}/${year}, ${hour}:${minute}:${second} ${Number(hour) >= 12 ? 'PM' : 'AM'}`,
    year: String(year),
    monthFolder: `${month}-${monthName}`,
  };
}

function setupReport(baseDir = 'reports') {
  const timestamp = createTimestamp();
  const directory = join(baseDir, timestamp.year, timestamp.monthFolder, 'dependencies');
  const fullPath = join(directory, `package-updates-${timestamp.short}.md`);

  if (!existsSync(directory)) {
    mkdirSync(directory, { recursive: true });
  }

  return { timestamp, fullPath };
}

class PackageUpdater {
  constructor(options = {}) {
    this.dryRun = options.dryRun || false;
    this.projectName = this.readProjectName();
    this.reportSetup = setupReport();
    this.results = {
      updated: [],
      skipped: [],
      failed: [],
      security: [],
      breaking: [],
      buildValid: null,
    };
  }

  log(message, type = 'info') {
    const prefix =
      {
        info: '📦',
        success: '✅',
        warning: '⚠️',
        error: '❌',
        security: '🔒',
      }[type] || 'ℹ️';

    console.log(`${prefix} ${message}`);
  }

  readProjectName() {
    try {
      const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
      return packageJson.description || packageJson.name || 'Unknown Project';
    } catch {
      return 'Unknown Project';
    }
  }

  async runCommand(command, description) {
    this.log(`Running: ${description}`, 'info');
    try {
      const output = execSync(command, { encoding: 'utf8', stdio: 'pipe' });
      return { success: true, output };
    } catch (error) {
      return { success: false, error: error.message, output: error.stdout };
    }
  }

  async checkOutdated() {
    this.log('Checking for outdated packages...', 'info');
    const result = await this.runCommand('pnpm outdated --format json', 'Package outdated check');

    // pnpm outdated returns exit code 1 when packages are outdated, but output is still valid
    const outputToCheck = result.output;

    if (outputToCheck && outputToCheck.trim()) {
      try {
        return JSON.parse(outputToCheck);
      } catch {
        this.log('Could not parse outdated packages JSON', 'warning');
        return {};
      }
    }
    return {};
  }

  async runSecurityAudit() {
    this.log('Running security audit...', 'security');
    const result = await this.runCommand('pnpm audit --json', 'Security audit');

    if (result.output) {
      try {
        return JSON.parse(result.output);
      } catch {
        this.log('Could not parse audit JSON, but command ran', 'warning');
        return null;
      }
    }
    return null;
  }

  async getHighRiskVulnerabilities() {
    this.log('Checking for high/critical vulnerabilities...', 'security');
    const result = await this.runCommand(
      'pnpm audit --audit-level high --json',
      'High-risk vulnerability check',
    );

    if (result.output) {
      try {
        return JSON.parse(result.output);
      } catch {
        this.log('Could not parse high-risk audit JSON', 'warning');
        return null;
      }
    }
    return null;
  }

  getPackageDependencyType() {
    try {
      const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
      const devDeps = Object.keys(packageJson.devDependencies || {});
      const prodDeps = Object.keys(packageJson.dependencies || {});
      return { devDeps, prodDeps };
    } catch {
      this.log('Could not read package.json for dependency analysis', 'warning');
      return { devDeps: [], prodDeps: [] };
    }
  }

  isDevDependencyPath(path, packageTypes) {
    const pathParts = path.split('>');
    if (pathParts.length < 2) return false;
    const rootDep = pathParts[1]; // Skip the "." at the beginning
    return packageTypes.devDeps.includes(rootDep);
  }

  categorizeUpdates(outdated) {
    const categories = {
      safe: [],
      minor: [],
      major: [],
      security: [],
    };

    Object.entries(outdated).forEach(([pkg, info]) => {
      const current = info.current?.split('.').map((n) => parseInt(n)) || [0, 0, 0];
      const latest = info.latest?.split('.').map((n) => parseInt(n)) || [0, 0, 0];

      if (latest[0] > current[0]) {
        categories.major.push({ pkg, ...info, type: 'major' });
      } else if (latest[1] > current[1]) {
        categories.minor.push({ pkg, ...info, type: 'minor' });
      } else if (latest[2] > current[2]) {
        categories.safe.push({ pkg, ...info, type: 'patch' });
      }
    });

    return categories;
  }

  async updateSafePackages(safeUpdates) {
    if (this.dryRun) {
      this.log(`[DRY RUN] Would update ${safeUpdates.length} safe packages:`, 'info');
      safeUpdates.forEach((update) => {
        this.log(
          `[DRY RUN] Would update ${update.pkg}: ${update.current} → ${update.latest}`,
          'info',
        );
        this.results.updated.push(update);
      });
      return;
    }

    this.log(`Updating ${safeUpdates.length} safe packages...`, 'info');

    for (const update of safeUpdates) {
      const result = await this.runCommand(
        `pnpm update ${update.pkg}`,
        `Updating ${update.pkg} from ${update.current} to ${update.latest}`,
      );

      if (result.success) {
        this.results.updated.push(update);
        this.log(`Updated ${update.pkg}`, 'success');
      } else {
        this.results.failed.push({ ...update, error: result.error });
        this.log(`Failed to update ${update.pkg}: ${result.error}`, 'error');
      }
    }
  }

  async validateUpdates() {
    if (this.dryRun) {
      this.log('[DRY RUN] Would validate updates with TypeScript check', 'info');
      return true;
    }

    this.log('Validating updates with TypeScript check...', 'info');
    const tscResult = await this.runCommand(this.typecheckCommand(), 'TypeScript validation');

    if (!tscResult.success) {
      this.log('TypeScript errors found after updates!', 'error');
      return false;
    }

    this.log('TypeScript validation passed', 'success');
    return true;
  }

  typecheckCommand() {
    try {
      const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
      const scripts = packageJson.scripts || {};
      if (scripts['lint:tsc']) return 'pnpm lint:tsc';
      if (scripts['typecheck']) return 'pnpm typecheck';
    } catch {
      // fall through to default below
    }
    return 'pnpm exec tsc --noEmit';
  }

  generateReport(outdated, audit, categories, highRiskAudit) {
    const totalVulns = audit?.metadata?.vulnerabilities
      ? (audit.metadata.vulnerabilities.critical || 0) +
        (audit.metadata.vulnerabilities.high || 0) +
        (audit.metadata.vulnerabilities.moderate || 0) +
        (audit.metadata.vulnerabilities.low || 0) +
        (audit.metadata.vulnerabilities.info || 0)
      : 0;

    const hasHighRisk =
      audit?.metadata?.vulnerabilities?.critical > 0 ||
      audit?.metadata?.vulnerabilities?.high > 0;

    const getVulnBreakdown = () => {
      if (!highRiskAudit?.advisories) return 'breakdown unavailable';
      const packageTypes = this.getPackageDependencyType();
      const vulns = Object.values(highRiskAudit.advisories).map((vuln) => ({
        isDevDependency: this.isDevDependencyPath(
          vuln.findings?.[0]?.paths?.[0] || '',
          packageTypes,
        ),
      }));
      const prodCount = vulns.filter((v) => !v.isDevDependency).length;
      const devCount = vulns.filter((v) => v.isDevDependency).length;
      return `🔴 ${prodCount} production, 🟡 ${devCount} development`;
    };

    const getVulnDetails = () => {
      if (!highRiskAudit?.advisories) return 'Details not available';
      const packageTypes = this.getPackageDependencyType();
      const vulns = Object.values(highRiskAudit.advisories).map((vuln) => ({
        ...vuln,
        isDevDependency: this.isDevDependencyPath(
          vuln.findings?.[0]?.paths?.[0] || '',
          packageTypes,
        ),
      }));

      const prodVulns = vulns.filter((v) => !v.isDevDependency);
      const devVulns = vulns.filter((v) => v.isDevDependency);
      let output = '';

      const formatVuln = (vuln) =>
        `##### ${vuln.severity.toUpperCase()}: ${vuln.title}
- **Package:** \`${vuln.module_name}\`
- **Vulnerable versions:** ${vuln.vulnerable_versions}
- **Patched versions:** ${vuln.patched_versions}
- **Path:** ${vuln.findings[0]?.paths[0] || 'N/A'}
- **More info:** ${vuln.url}`;

      if (prodVulns.length > 0) {
        output += `#### 🔴 PRODUCTION DEPENDENCIES (${prodVulns.length}) - IMMEDIATE ACTION REQUIRED\n\n${prodVulns.map(formatVuln).join('\n\n')}`;
      }
      if (devVulns.length > 0) {
        output += `${prodVulns.length > 0 ? '\n\n' : ''}#### 🟡 DEVELOPMENT DEPENDENCIES (${devVulns.length}) - LOWER PRIORITY\n\n${devVulns.map(formatVuln).join('\n\n')}`;
      }
      if (prodVulns.length === 0 && devVulns.length === 0) {
        output = 'Details not available';
      }

      return output;
    };

    const reportContent = `# Package Update Report

**Date:** ${this.reportSetup.timestamp.formatted}
**Project:** ${this.projectName}
**Generated by:** Package Update Script

## Summary

- **Safe updates applied:** ${this.results.updated.length}
- **Updates requiring review:** ${categories.minor.length + categories.major.length}
- **Failed updates:** ${this.results.failed.length}
- **Security vulnerabilities:** ${totalVulns}${hasHighRisk ? ` (${getVulnBreakdown()})` : ''}

## ✅ Successfully Updated Packages

${this.results.updated.map((pkg) => `- \`${pkg.pkg}\`: ${pkg.current} → ${pkg.latest}`).join('\n') || 'No packages were updated automatically.'}

## ⚠️ Packages Requiring Manual Review

### Minor Version Updates (Safe but test recommended)
${categories.minor.map((pkg) => `- \`${pkg.pkg}\`: ${pkg.current} → **${pkg.latest}** (${pkg.type} update)`).join('\n') || 'None'}

### Major Version Updates (Breaking Changes Possible)
${categories.major.map((pkg) => `- \`${pkg.pkg}\`: ${pkg.current} → **${pkg.latest}** (${pkg.type} update - review breaking changes)`).join('\n') || 'None'}

## 🔒 Security Audit Results

${
  totalVulns > 0
    ? `**Total vulnerabilities:** ${totalVulns}
- **Critical:** ${audit.metadata.vulnerabilities.critical || 0}
- **High:** ${audit.metadata.vulnerabilities.high || 0}
- **Moderate:** ${audit.metadata.vulnerabilities.moderate || 0}
- **Low:** ${audit.metadata.vulnerabilities.low || 0}

${
  hasHighRisk
    ? `### 🚨 HIGH-RISK VULNERABILITIES DETECTED

${getVulnDetails()}

🔴 **URGENT:** High/critical vulnerabilities require immediate attention!`
    : ''
}

⚠️ **Action required:** Run \`pnpm audit --fix\` to address security issues.`
    : '✅ No security vulnerabilities found.'
}

## 📋 Recommended Next Steps

### Immediate Actions
${this.results.updated.length > 0 ? '1. ✅ Test updated packages in development environment' : '1. No immediate updates applied'}
2. Run test suite: \`pnpm test\`
3. Build and validate: \`pnpm build\`

### Manual Review Required
${categories.minor.length > 0 ? `1. Review ${categories.minor.length} minor updates for compatibility` : ''}
${categories.major.length > 0 ? `2. Plan migration for ${categories.major.length} major version updates` : ''}
${totalVulns > 0 ? `3. Address ${totalVulns} security vulnerabilities` : ''}

## 🛠️ Commands for Manual Updates

\`\`\`bash
# Update minor versions (review changes first)
${categories.minor.map((pkg) => `pnpm update ${pkg.pkg}`).join('\n') || '# None'}

# Update major versions (test thoroughly)
${categories.major.map((pkg) => `pnpm update ${pkg.pkg}@latest  # Review breaking changes first`).join('\n') || '# None'}

# Fix security issues
${
  hasHighRisk
    ? `# 🚨 PRIORITY: Fix production high/critical vulnerabilities first
pnpm audit --audit-level high --prod --fix

# Fix development high/critical vulnerabilities
pnpm audit --audit-level high --dev --fix

# Then fix remaining issues (all severities)`
    : '# Fix all security issues'
}
pnpm audit --fix
\`\`\`

## 📊 Update Statistics

- **Total packages checked:** ${Object.keys(outdated).length}
- **Patch updates applied:** ${this.results.updated.filter((p) => p.type === 'patch').length}
- **Minor updates pending:** ${categories.minor.length}
- **Major updates pending:** ${categories.major.length}
- **Build validation:** ${this.results.buildValid === null ? 'N/A (no safe updates applied)' : this.results.buildValid ? '✅ Passed' : '❌ Failed'}

---

**Next Review Date:** ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString()}
**Update Frequency:** Monthly for security patches, quarterly for major updates
**Risk Level:** ${this.results.updated.length > 0 ? 'Low (safe updates applied)' : 'None (no updates needed)'}
`;

    writeFileSync(this.reportSetup.fullPath, reportContent);
    this.log(`Report generated: ${this.reportSetup.fullPath}`, 'success');
    return this.reportSetup.fullPath;
  }

  async run() {
    this.log('Starting package update process...', 'info');

    try {
      const outdated = await this.checkOutdated();
      if (Object.keys(outdated).length === 0) {
        this.log('All packages are up to date!', 'success');
        return;
      }

      const audit = await this.runSecurityAudit();
      const highRiskAudit = await this.getHighRiskVulnerabilities();
      const categories = this.categorizeUpdates(outdated);

      if (categories.safe.length > 0) {
        await this.updateSafePackages(categories.safe);
        this.results.buildValid = await this.validateUpdates();

        if (!this.results.buildValid) {
          this.log('Updates caused TypeScript errors - manual review needed!', 'error');
        }
      } else {
        this.log('No safe updates available - all updates require manual review', 'warning');
      }

      const reportPath = this.generateReport(outdated, audit, categories, highRiskAudit);
      this.log('Package update process completed!', 'success');
      this.log(`Review the report: ${reportPath}`, 'info');
    } catch (error) {
      this.log(`Update process failed: ${error.message}`, 'error');
      process.exit(1);
    }
  }
}

// CLI interface
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');

if (args.includes('--help')) {
  console.log(`
Package Update Script

Usage:
  node update-packages.mjs [options]

Options:
  --dry-run    Show what would be updated without making changes
  --help       Show this help message

Examples:
  node update-packages.mjs
  node update-packages.mjs --dry-run
`);
  process.exit(0);
}

const updater = new PackageUpdater({ dryRun });
updater.run().catch(console.error);
