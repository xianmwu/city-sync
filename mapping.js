#!/usr/bin/env node

/**
 * City Mapping System for Synchronization between city.csv and city.json
 * This script creates a mapping between cities in both formats and identifies
 * which cities from city.json need to be added to city.csv
 * 
 * Usage: node mapping.js
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

class CityMapper {
    constructor(csvPath = 'data/city.csv', jsonPath = 'data/city.json') {
        this.csvPath = csvPath;
        this.jsonPath = jsonPath;
        this.csvCities = {};
        this.jsonCities = {};
        this.mapping = {};
        this.missingCities = [];
    }

    async parseCSV() {
        try {
            const content = fs.readFileSync(this.csvPath, 'utf-8');
            const lines = content.trim().split('\n');
            
            // Skip header
            for (let i = 1; i < lines.length; i++) {
                const line = lines[i].trim();
                if (line) {
                    const parts = line.split(',');
                    if (parts.length >= 3) {
                        const [seqNum, code, ...nameParts] = parts;
                        const name = nameParts.join(',');
                        const cleanName = this.cleanCityName(name);
                        this.csvCities[cleanName] = {
                            originalName: name,
                            code: code,
                            seqNum: seqNum
                        };
                    }
                }
            }
            console.log(`Parsed ${Object.keys(this.csvCities).length} cities from CSV`);
        } catch (error) {
            console.error(`Error reading CSV: ${error.message}`);
        }
    }

    async parseJSON() {
        try {
            const content = fs.readFileSync(this.jsonPath, 'utf-8');
            // Parse JSON array - handle the format as shown in the file
            const cities = eval(content);
            
            for (const cityStr of cities) {
                if (typeof cityStr === 'string') {
                    const parts = cityStr.split('|');
                    if (parts.length >= 3) {
                        const [name, pinyin, code, initial] = parts;
                        const cleanName = this.cleanCityName(name);
                        this.jsonCities[cleanName] = {
                            originalName: name,
                            pinyin: pinyin,
                            code: code,
                            initial: initial,
                            fullEntry: cityStr
                        };
                    }
                }
            }
            console.log(`Parsed ${Object.keys(this.jsonCities).length} cities from JSON`);
        } catch (error) {
            console.error(`Error reading JSON: ${error.message}`);
        }
    }

    cleanCityName(name) {
        // Remove common suffixes for better matching
        const suffixes = ['市', '县', '区', '盟', '州', '旗', '自治县', '自治州', '特别行政区'];
        let clean = name;
        
        for (const suffix of suffixes) {
            if (clean.endsWith(suffix)) {
                clean = clean.slice(0, -suffix.length);
                break;
            }
        }
        
        return clean.trim();
    }

    isSimilarName(name1, name2) {
        // Exact match
        if (name1 === name2) return true;
        
        // Contains match
        if (name1.includes(name2) || name2.includes(name1)) return true;
        
        // Remove spaces and compare
        if (name1.replace(/\s/g, '') === name2.replace(/\s/g, '')) return true;
        
        return false;
    }

    createMapping() {
        this.mapping = {};
        
        // Direct matches
        for (const [csvName, csvData] of Object.entries(this.csvCities)) {
            if (this.jsonCities[csvName]) {
                this.mapping[csvName] = {
                    csv: csvData,
                    json: this.jsonCities[csvName],
                    matchType: 'exact'
                };
            }
        }
        
        // Similar matches
        for (const [csvName, csvData] of Object.entries(this.csvCities)) {
            if (!this.mapping[csvName]) {
                for (const [jsonName, jsonData] of Object.entries(this.jsonCities)) {
                    if (this.isSimilarName(csvName, jsonName)) {
                        this.mapping[csvName] = {
                            csv: csvData,
                            json: jsonData,
                            matchType: 'similar'
                        };
                        break;
                    }
                }
            }
        }
        
        console.log(`Created mapping for ${Object.keys(this.mapping).length} cities`);
    }

    findMissingCities() {
        this.missingCities = [];
        
        const mappedJsonEntries = new Set();
        for (const mappingData of Object.values(this.mapping)) {
            mappedJsonEntries.add(mappingData.json.fullEntry);
        }
        
        for (const jsonData of Object.values(this.jsonCities)) {
            if (!mappedJsonEntries.has(jsonData.fullEntry)) {
                this.missingCities.push(jsonData);
            }
        }
        
        console.log(`Found ${this.missingCities.length} missing cities`);
    }

    generateNextCsvCode() {
        let maxCode = 0;
        
        for (const csvData of Object.values(this.csvCities)) {
            const code = parseInt(csvData.code);
            if (!isNaN(code)) {
                maxCode = Math.max(maxCode, code);
            }
        }
        
        return String(maxCode + 1).padStart(6, '0');
    }

    createSynchronizationReport() {
        const report = [];
        
        report.push("=== City Mapping Report ===");
        report.push(`Total cities in CSV: ${Object.keys(this.csvCities).length}`);
        report.push(`Total cities in JSON: ${Object.keys(this.jsonCities).length}`);
        report.push(`Mapped cities: ${Object.keys(this.mapping).length}`);
        report.push(`Missing cities (need to add): ${this.missingCities.length}`);
        report.push("");
        
        if (this.missingCities.length > 0) {
            report.push("=== Cities to Add to CSV ===");
            this.missingCities.forEach((city, index) => {
                const nextCode = this.generateNextCsvCode();
                report.push(`${index + 1}. ${city.originalName} (Code: ${nextCode})`);
            });
        }
        
        return report.join('\n');
    }

    generateCsvUpdates() {
        const updates = [];
        
        let currentSeq = 0;
        for (const csvData of Object.values(this.csvCities)) {
            currentSeq = Math.max(currentSeq, parseInt(csvData.seqNum));
        }
        currentSeq++;
        
        let currentCode = parseInt(this.generateNextCsvCode());
        
        for (const city of this.missingCities) {
            updates.push({
                seqNum: currentSeq.toString(),
                code: currentCode.toString().padStart(6, '0'),
                name: city.originalName,
                originalJson: city.fullEntry
            });
            currentSeq++;
            currentCode++;
        }
        
        return updates;
    }

    saveMapping(outputPath = "mapping_report.txt") {
        const report = this.createSynchronizationReport();
        fs.writeFileSync(outputPath, report, 'utf-8');
        console.log(`Mapping report saved to ${outputPath}`);
    }

    saveCsvUpdates(outputPath = "csv_updates.csv") {
        const updates = this.generateCsvUpdates();
        
        if (updates.length > 0) {
            const header = ['序号', '编码', '名称', '原始JSON数据'];
            const csvContent = [header.join(',')];
            
            updates.forEach(update => {
                csvContent.push([
                    update.seqNum,
                    update.code,
                    update.name,
                    update.originalJson
                ].join(','));
            });
            
            fs.writeFileSync(outputPath, csvContent.join('\n'), 'utf-8');
            console.log(`CSV updates saved to ${outputPath}`);
        } else {
            console.log("No updates needed");
        }
    }

    async runAnalysis() {
        console.log("Starting city mapping analysis...");
        
        await this.parseCSV();
        await this.parseJSON();
        this.createMapping();
        this.findMissingCities();
        
        // Save results
        this.saveMapping();
        this.saveCsvUpdates();
        
        // Print summary
        const report = this.createSynchronizationReport();
        console.log('\n' + report);
        
        return {
            csvCount: Object.keys(this.csvCities).length,
            jsonCount: Object.keys(this.jsonCities).length,
            mappedCount: Object.keys(this.mapping).length,
            missingCount: this.missingCities.length,
            missingCities: this.missingCities
        };
    }

    // Utility method to check for new cities in JSON
    async checkForNewCities() {
        await this.parseCSV();
        await this.parseJSON();
        this.createMapping();
        this.findMissingCities();
        
        if (this.missingCities.length > 0) {
            console.log(`Found ${this.missingCities.length} new cities to add:`);
            this.missingCities.forEach(city => {
                console.log(`- ${city.originalName} (${city.code})`);
            });
        } else {
            console.log("No new cities found in JSON");
        }
        
        return this.missingCities;
    }

    // Method to append missing cities to CSV
    async appendToCsv() {
        const updates = this.generateCsvUpdates();
        if (updates.length === 0) {
            console.log("No cities to append");
            return;
        }
        
        const csvLines = updates.map(update => 
            `${update.seqNum},${update.code},${update.name}`
        );
        
        const existingContent = fs.readFileSync(this.csvPath, 'utf-8');
        const newContent = existingContent + '\n' + csvLines.join('\n');
        
        fs.writeFileSync(this.csvPath, newContent, 'utf-8');
        console.log(`Appended ${updates.length} cities to ${this.csvPath}`);
    }
}

// CLI functionality
async function main() {
    const args = process.argv.slice(2);
    const mapper = new CityMapper();
    
    if (args.includes('--help') || args.includes('-h')) {
        console.log(`
City Mapping System

Usage: node mapping.js [options]

Options:
  --help, -h           Show this help message
  --check             Check for new cities in JSON
  --append            Append missing cities to CSV
  --report            Generate detailed mapping report
  
Examples:
  node mapping.js           # Run full analysis
  node mapping.js --check   # Check for new cities
  node mapping.js --append  # Add missing cities to CSV
        `);
        return;
    }
    
    try {
        if (args.includes('--check')) {
            await mapper.checkForNewCities();
        } else if (args.includes('--append')) {
            await mapper.parseCSV();
            await mapper.parseJSON();
            mapper.createMapping();
            mapper.findMissingCities();
            await mapper.appendToCsv();
        } else if (args.includes('--report')) {
            await mapper.runAnalysis();
        } else {
            // Default: run full analysis
            const results = await mapper.runAnalysis();
            
            console.log('\n=== Final Summary ===');
            Object.entries(results).forEach(([key, value]) => {
                if (key !== 'missingCities') {
                    console.log(`${key}: ${value}`);
                }
            });
        }
    } catch (error) {
        console.error('Error:', error.message);
    }
}

// Export for use as module
if (require.main === module) {
    main();
} else {
    module.exports = CityMapper;
}