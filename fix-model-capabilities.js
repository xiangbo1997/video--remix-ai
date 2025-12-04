// 修复AI模型的capabilities配置
const { MongoClient } = require('mongodb');

const MONGODB_URI = 'mongodb://localhost:27017';
const DB_NAME = 'videoremix';

async function fixModelCapabilities() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    await client.connect();
    console.log('✅ Connected to MongoDB');
    
    const db = client.db(DB_NAME);
    const collection = db.collection('aimodels');
    
    // 查看当前所有模型
    const models = await collection.find({}).toArray();
    console.log(`\n📊 Found ${models.length} AI models:`);
    models.forEach(model => {
      console.log(`  - ${model.name} (${model.provider})`);
      console.log(`    capabilities:`, model.capabilities);
    });
    
    // 更新所有Claude模型，添加videoAnalysis能力
    const result = await collection.updateMany(
      { provider: 'claude' },
      {
        $set: {
          'capabilities.videoAnalysis': true,
          'capabilities.textGeneration': true,
        }
      }
    );
    
    console.log(`\n✅ Updated ${result.modifiedCount} Claude models with videoAnalysis capability`);
    
    // 验证更新
    const updatedModels = await collection.find({ provider: 'claude' }).toArray();
    console.log(`\n📊 Updated Claude models:`);
    updatedModels.forEach(model => {
      console.log(`  - ${model.name}`);
      console.log(`    capabilities:`, model.capabilities);
    });
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await client.close();
    console.log('\n✅ Connection closed');
  }
}

fixModelCapabilities();
