const HIGH_RISK_LEVELS = new Set(['high', 'critical', 'severe']);
const MEDIUM_RISK_LEVELS = new Set(['medium', 'elevated']);

export function normalizeVendorRequest(input) {
  const vendor = String(input?.vendor ?? '').trim();
  const transaction = String(input?.transaction ?? '').trim();
  const purpose = String(input?.purpose ?? '').trim();
  const amountUsd = Number(input?.amountUsd);
  const threshold = Number(input?.threshold ?? 65);

  if (vendor.length < 2 || vendor.length > 120) {
    throw new Error('Vendor must be between 2 and 120 characters.');
  }
  if (transaction.length < 8 || transaction.length > 4_000) {
    throw new Error('Transaction evidence must be between 8 and 4000 characters.');
  }
  if (purpose.length < 4 || purpose.length > 300) {
    throw new Error('Purpose must be between 4 and 300 characters.');
  }
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1_000_000) {
    throw new Error('Purchase amount must be greater than 0 and no more than 1,000,000 USD.');
  }
  if (!Number.isFinite(threshold) || threshold < 1 || threshold > 100) {
    throw new Error('Risk threshold must be between 1 and 100.');
  }

  return { vendor, transaction, purpose, amountUsd, threshold };
}

function parseRiskScore(result) {
  const values = [
    result?.risk_score,
    result?.riskScore,
    result?.score,
    result?.result?.risk_score,
    result?.result?.riskScore,
    result?.result?.score,
  ];
  for (const value of values) {
    const score = Number(value);
    if (Number.isFinite(score)) return Math.max(0, Math.min(100, score));
  }
  return null;
}

function parseRiskLevel(result) {
  const values = [
    result?.risk_level,
    result?.riskLevel,
    result?.level,
    result?.result?.risk_level,
    result?.result?.riskLevel,
    result?.result?.level,
  ];
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim().toLowerCase();
    }
  }
  return null;
}

export function decideVendorPayment(request, intelligence) {
  const riskScore = parseRiskScore(intelligence);
  const riskLevel = parseRiskLevel(intelligence);
  const exceedsScore = riskScore !== null && riskScore >= request.threshold;
  const explicitlyDangerous = riskLevel
    ? HIGH_RISK_LEVELS.has(riskLevel)
    : false;
  const requiresReview = riskLevel ? MEDIUM_RISK_LEVELS.has(riskLevel) : false;

  if (exceedsScore || explicitlyDangerous) {
    return {
      decision: 'block',
      reason:
        riskScore !== null
          ? `Risk ${riskScore.toFixed(1)} meets the ${request.threshold} threshold.`
          : `Risk level ${riskLevel} is above the allowed policy.`,
      riskScore,
      riskLevel,
    };
  }

  if (riskScore === null && riskLevel === null) {
    return {
      decision: 'review',
      reason: 'The intelligence response did not contain a supported risk score.',
      riskScore,
      riskLevel,
    };
  }

  if (requiresReview) {
    return {
      decision: 'review',
      reason: `Risk level ${riskLevel} requires human approval before payment.`,
      riskScore,
      riskLevel,
    };
  }

  return {
    decision: 'allow',
    reason:
      riskScore === null
        ? `Risk level ${riskLevel} is below the blocked policy bands.`
        : `Risk ${riskScore.toFixed(1)} is below the ${request.threshold} threshold.`,
    riskScore,
    riskLevel,
  };
}
