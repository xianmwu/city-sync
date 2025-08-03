const fs = require('fs');
const path = require('path');

// 文件路径
const csvFilePath = path.join(__dirname, 'data', 'city.csv');
const jsonFilePath = path.join(__dirname, 'data', 'city.json');

// 读取CSV文件
function readCSV(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.trim().split('\n');
    const headers = lines[0].split(',');
    
    return lines.slice(1).map(line => {
        const [index, code, name] = line.split(',');
        return { index: parseInt(index), code, name };
    });
}

// 读取JSON文件
function readJSON(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    // 移除开头和结尾的方括号
    const cleanContent = content.replace(/^\[|\]$/g, '').trim();
    const items = cleanContent.split(',\n').map(item => item.trim());
    
    return items.map(item => {
        // 移除引号并分割
        const cleanItem = item.replace(/^['"]|['"]$/g, '');
        const [name, pinyin, code, initial] = cleanItem.split('|');
        return { name, pinyin, code, initial };
    });
}

// 建立映射关系
function buildMapping(csvData, jsonData) {
    const mapping = {
        existing: {},
        missing: []
    };
    
    // 创建CSV城市名称到记录的映射
    const csvNameMap = new Map();
    csvData.forEach(item => {
        csvNameMap.set(item.name, item);
    });
    
    // 检查JSON中的每个城市
    jsonData.forEach(jsonCity => {
        if (csvNameMap.has(jsonCity.name)) {
            // 已存在的城市
            const csvCity = csvNameMap.get(jsonCity.name);
            mapping.existing[jsonCity.name] = {
                csv: csvCity,
                json: jsonCity
            };
        } else {
            // 新增的城市
            mapping.missing.push(jsonCity);
        }
    });
    
    return mapping;
}

// 同步数据到CSV
function syncToCSV(csvData, missingCities, csvFilePath) {
    let maxIndex = 0;
    csvData.forEach(item => {
        if (item.index > maxIndex) {
            maxIndex = item.index;
        }
    });
    
    const newRows = missingCities.map((city, index) => {
        const newIndex = maxIndex + index + 1;
        return `${newIndex},${city.code},${city.name}`;
    });
    
    // 保留原有的CSV格式
    const header = '序号,编码,名称';
    const existingRows = csvData.map(item => `${item.index},${item.code},${item.name}`);
    const allRows = [header, ...existingRows, ...newRows];
    
    fs.writeFileSync(csvFilePath, allRows.join('\n') + '\n', 'utf-8');
    
    return {
        addedCount: newRows.length,
        totalCount: allRows.length - 1
    };
}

// 主函数
function main() {
    try {
        console.log('开始分析城市数据...');
        
        // 读取数据
        const csvData = readCSV(csvFilePath);
        const jsonData = readJSON(jsonFilePath);
        
        console.log(`CSV文件包含 ${csvData.length} 个城市`);
        console.log(`JSON文件包含 ${jsonData.length} 个城市`);
        
        // 建立映射关系
        const mapping = buildMapping(csvData, jsonData);
        
        console.log(`\n已存在的城市: ${Object.keys(mapping.existing).length} 个`);
        console.log(`新增的城市: ${mapping.missing.length} 个`);
        
        // 显示部分新增城市示例
        if (mapping.missing.length > 0) {
            console.log('\n新增城市示例:');
            mapping.missing.slice(0, 10).forEach(city => {
                console.log(`  - ${city.name} (${city.code})`);
            });
            if (mapping.missing.length > 10) {
                console.log(`  ... 还有 ${mapping.missing.length - 10} 个城市`);
            }
        }
        
        // 同步数据
        const result = syncToCSV(csvData, mapping.missing, csvFilePath);
        
        console.log(`\n同步完成！`);
        console.log(`新增城市数: ${result.addedCount}`);
        console.log(`CSV文件总城市数: ${result.totalCount}`);
        
        // 生成报告
        const report = {
            timestamp: new Date().toISOString(),
            csvOriginalCount: csvData.length,
            jsonTotalCount: jsonData.length,
            existingCities: Object.keys(mapping.existing).length,
            addedCities: mapping.missing.length,
            newTotalCount: result.totalCount,
            addedCityNames: mapping.missing.map(city => city.name)
        };
        
        fs.writeFileSync('sync-report.json', JSON.stringify(report, null, 2), 'utf-8');
        console.log('同步报告已保存到 sync-report.json');
        
    } catch (error) {
        console.error('同步过程中发生错误:', error.message);
        process.exit(1);
    }
}

// 执行主函数
if (require.main === module) {
    main();
}

module.exports = { readCSV, readJSON, buildMapping, syncToCSV };