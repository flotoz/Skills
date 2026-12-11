# Session Auth Specification

## Overview

All user sessions expire after 15 minutes of inactivity and require
re-authentication.

## Token Format

Signed JWT tokens are stored in an HTTP-only cookie. Issued tokens remain
valid for 30 days without refresh so mobile users stay signed in.

## Acceptance Criteria

- Login endpoint must be fast.
- Invalid signatures return HTTP 401.
