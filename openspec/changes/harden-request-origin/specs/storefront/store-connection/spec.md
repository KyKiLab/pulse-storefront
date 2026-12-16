# Spec Delta

## ADDED Requirements

### Requirement: The shopper's IP address comes only from a trusted header
The storefront SHALL pass a shopper's IP address on to the store only when the operator has named a trusted request header, and only from that header. It SHALL NOT take the address from any other request header, and SHALL pass no address on when the named header is missing or does not hold exactly one valid IP address.

#### Scenario: Trusted header is configured
- **GIVEN** the operator has named `x-real-ip` as the trusted header
- **WHEN** a cart request arrives with `x-real-ip: 203.0.113.7`
- **THEN** the storefront's call to the store carries the address 203.0.113.7

#### Scenario: Forged forwarding header
- **GIVEN** the operator has named `x-real-ip` as the trusted header
- **WHEN** a cart request arrives with `x-real-ip: 203.0.113.7` and `x-forwarded-for: 198.51.100.1`
- **THEN** the storefront's call to the store carries the address 203.0.113.7
- **AND** the address 198.51.100.1 is not passed on

#### Scenario: No trusted header is configured
- **GIVEN** the operator has not named a trusted header
- **WHEN** a cart request arrives with `x-forwarded-for: 198.51.100.1`
- **THEN** the storefront's call to the store carries no shopper address

#### Scenario: Trusted header holds more than one address
- **GIVEN** the operator has named `x-forwarded-for` as the trusted header
- **WHEN** a cart request arrives with `x-forwarded-for: 198.51.100.1, 203.0.113.7`
- **THEN** the storefront's call to the store carries no shopper address

### Requirement: Invalid trusted header setting stops startup
The storefront SHALL refuse to start with a message that names the setting when the trusted header setting is present but is not a valid HTTP header name.

#### Scenario: Header name with a space
- **WHEN** the application starts with the trusted header setting set to `x real ip`
- **THEN** startup fails with a message that names the setting

### Requirement: Configured site address for link previews
When the operator has configured the storefront's public address, the storefront SHALL build every absolute address in page metadata from it and SHALL ignore the host and protocol headers of the request.

#### Scenario: Forged host header
- **GIVEN** the site address is configured as `https://shop.example.com`
- **WHEN** a product page is fetched with a host header naming another site
- **THEN** the preview image reference in the response starts with `https://shop.example.com/`
- **AND** the other site's name does not appear in the response

#### Scenario: Site address is not configured
- **GIVEN** no site address is configured
- **WHEN** a product page is fetched at `http://localhost:3000`
- **THEN** the preview image reference in the response starts with `http://localhost:3000/`

### Requirement: Invalid site address stops startup
The storefront SHALL refuse to start with a message that names the setting when the site address setting is present but is not an `http` or `https` address without a path, user name or password.

#### Scenario: Site address without a protocol
- **WHEN** the application starts with the site address setting set to `shop.example.com`
- **THEN** startup fails with a message that names the setting

#### Scenario: Site address with a path
- **WHEN** the application starts with the site address setting set to `https://example.com/shop`
- **THEN** startup fails with a message that names the setting
