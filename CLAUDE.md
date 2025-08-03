# City-Sync Repository Guide

# 语言规范  
所有对话和文档都使用中文

## Overview
This repository contains comprehensive Chinese city data with administrative divisions, used as a data source for city mapping and lookup services. The data includes both domestic Chinese cities and international locations.

## Data Structure

### Files
- `data/city.csv` - Basic city enumeration (776 entries)
- `data/city.json` - Detailed city database (3769 entries) with Chinese names, pinyin transliteration, administrative codes, and initial letters

### Data Format

#### city.csv Structure
```
序号,编码,名称
1,001000,昌江
2,001011,乐东
...
```

#### city.json Structure
```json
[
  "阿拉善盟|Alashanmeng|152900|A",
  "鞍山市|Anshan|210300|A",
  ...
]
```
Each entry format: `中文名称|pinyin|administrative_code|initial_letter`

## Usage Patterns

### Common Operations
1. **City Lookup**: Search by name, pinyin, or administrative code
2. **Initial Filtering**: Filter cities by first letter (A-Z)
3. **Administrative Code Mapping**: Map between city names and codes
4. **International Support**: Includes Taiwan, Hong Kong, Macau, and international cities

### Data Processing Commands
```bash
# Count total cities
cat data/city.json | wc -l

# Extract all pinyin names
jq -r '.[]' data/city.json | cut -d'|' -f2

# Find cities by initial letter
grep "|A$" data/city.json

# Search by city name
grep "北京" data/city.json

# Validate CSV format
awk -F, 'NF==3 {next} {print "Line " NR ": invalid format"}' data/city.csv
```

## Administrative Code System
- Uses 6-digit codes following Chinese administrative division standards
- First 2 digits: Province/autonomous region/municipality
- Middle 2 digits: Prefecture-level city
- Last 2 digits: County/district level

## Special Notes
- This is a **data repository** - no application code exists
- Data covers all levels: provinces, prefectures, counties, districts
- Includes special administrative regions and international cities
- Regular updates needed for administrative changes

## Development Setup
Since this is a data repository:
1. No build process required
2. No dependencies to install
3. Direct usage of JSON/CSV files
4. Consider validation scripts for data integrity

## Validation Tools
```bash
# Check for duplicate codes
cat data/city.json | cut -d'|' -f3 | sort | uniq -d

# Verify CSV header format
head -1 data/city.csv | grep -q "序号,编码,名称" && echo "Valid header"

# JSON syntax check
jq empty data/city.json && echo "Valid JSON"
```

## Integration Examples
- Web APIs: Serve JSON data directly
- Database imports: Convert to SQL insert statements
- Mobile apps: Use as static resource for offline lookup
- Analytics: Administrative division mapping and analysis