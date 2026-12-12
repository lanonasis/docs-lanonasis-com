---
sidebar_position: 1
title: Compliance Overview
description: Security controls v-secure is designed around, and how to request compliance documentation.
---

## Compliance Overview

This page describes the security controls v-secure is designed around.

:::info
No certification, attestation or audit report has been published for v-secure. If you need
compliance documentation for a vendor review, contact compliance@lanonasis.com.
:::

## Security Standards

### Encryption

- **At Rest**: AES-256-GCM encryption for all data
- **In Transit**: TLS 1.3 for all communications
- **Key Management**: Hardware Security Module (HSM) backed

### Access Control

- Multi-factor authentication (MFA)
- Role-based access control (RBAC)
- Principle of least privilege
- Regular access reviews

### Audit Logging

- Immutable audit trails
- HMAC-signed logs
- Tamper-proof storage
- Retention policies

## Compliance Features

### Data Residency

Choose where your data is stored:

```typescript
const client = new VSecureClient({
  region: 'eu-west-1',
  dataResidency: {
    allowedRegions: ['eu-west-1', 'eu-central-1'],
    disableCrossRegion: true
  }
});
```

### Audit Trails

Complete visibility into all operations:

```bash
# Export audit logs for compliance review
vsecure audit:export \
  --format syslog \
  --since 90d \
  --output ./compliance-audit.log
```

### Access Reports

Generate access reports for compliance teams:

```bash
vsecure compliance:report \
  --type access-control \
  --period Q1-2024
```

### Data Processing Agreements

Contact compliance@lanonasis.com about:
- Standard data processing terms
- Custom agreements

## Compliance Automation

### Automated Reports

Schedule automatic compliance reports:

```typescript
await client.compliance.configureReporting({
  schedule: 'monthly',
  reports: ['access-control'],
  recipients: ['compliance@example.com']
});
```

### Policy Enforcement

Enforce security policies automatically:

```typescript
await client.compliance.enforcePolicy({
  secretExpiration: '90d',
  keyRotation: '30d',
  mfaRequired: true,
  minPasswordLength: 16
});
```

### Continuous Monitoring

Monitor compliance status:

```bash
vsecure compliance:status
```

## Documentation

Ask compliance@lanonasis.com about the availability of:

- Security policies
- Incident response procedures
- Business continuity plans
- Disaster recovery plans
- Privacy policies

## Support

For compliance questions:

- **Email**: compliance@lanonasis.com
- **Documentation**: [docs.lanonasis.com/v-secure/compliance](https://docs.lanonasis.com/v-secure/compliance)

## Next Steps

- [API Reference](../api/overview) - API documentation
- [Audit Logs](../api/audit-logs) - Security audit trails
- [Getting Started](../getting-started) - Quick start guide
