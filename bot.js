require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, PermissionsBitField, ChannelType } = require('discord.js');
const config = require('./config.json');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.MessageContent // تم تفعيلها لقراءة أوامر الأسعار
    ]
});

const COLORS = {
    CYAN: '#00F5FF',
    GOLD: '#FFD700',
    BLACK: '#06070B'
};

const hexToDiscordColor = (hex) => parseInt(hex.replace('#', ''), 16);

// دالة جلب الأسعار مباشرة من Binance API
async function fetchBinancePrice(symbol) {
    try {
        // تحويل الرمز إلى صيغة بينانس (مثال: BNB转化为BNBUSDT)
        const pair = `${symbol.toUpperCase()}USDT`;
        const response = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${pair}`);
        
        if (!response.ok) throw new Error('Symbol not found');
        
        const data = await response.json();
        return parseFloat(data.price).toFixed(2);
    } catch (error) {
        console.error('Error fetching price:', error);
        return null;
    }
}

// إنشاء الأدوار والقنوات تلقائياً (النظام الأساسي المستقر)
async function setupGuild(guild) {
    console.log(`⚡ Starting auto-setup for: ${guild.name}`);
    for (const roleData of config.roles) {
        const existingRole = guild.roles.cache.find(r => r.name === roleData.name);
        if (!existingRole) {
            await guild.roles.create({
                name: roleData.name,
                color: hexToDiscordColor(roleData.color),
                permissions: roleData.permissions, 
                position: roleData.position,
                hoist: roleData.hoist,
                mentionable: roleData.mentionable,
                reason: 'Aethera Auto-Setup'
            });
        }
    }

    await new Promise(res => setTimeout(res, 2000));

    for (const cat of config.categories) {
        const category = await guild.channels.create({
            name: cat.name,
            type: ChannelType.GuildCategory,
            reason: 'Aethera Auto-Setup'
        });

        let overwrites = [];
        if (cat.restricted === 'VIP') {
            const vip = guild.roles.cache.find(r => r.name === '✨ Elite Member');
            if (vip) overwrites = [
                { id: guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                { id: vip.id, allow: [PermissionsBitField.Flags.ViewChannel] }
            ];
        } else if (cat.restricted === 'STAFF') {
            const admin = guild.roles.cache.find(r => r.name === '🔷 System Admin');
            if (admin) overwrites = [
                { id: guild.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                { id: admin.id, allow: [PermissionsBitField.Flags.ViewChannel] }
            ];
        }

        for (const ch of cat.channels) {
            await guild.channels.create({
                name: ch.name,
                type: ch.type,
                parent: category.id,
                permissionOverwrites: overwrites.length > 0 ? overwrites : undefined,
                reason: 'Aethera Auto-Setup'
            });
        }
    }
    console.log(`✅ Setup complete for: ${guild.name}`);
}

// تهيئة السيرفر عند الدخول
client.on('guildCreate', async (guild) => {
    const sysChannel = guild.systemChannel || guild.channels.cache.find(ch => ch.type === ChannelType.GuildText);
    if (!sysChannel) return;

    const loading = await sysChannel.send('⚙️ **جاري تهيئة Aethera System...**\n⏱️ يرجى الانتظار دقيقة واحدة...');
    try {
        await setupGuild(guild);
        await loading.edit({
            content: '',
            embeds: [new EmbedBuilder()
                .setColor(COLORS.GOLD)
                .setTitle('✅ تم الإعداد بنجاح!')
                .setDescription('تم بناء الهيكل الافتراضي بنجاح ونظام الـ Web3 جاهز للاستخدام الفوري.')
                .setFooter({ text: 'Aethera System V6' })
                .setTimestamp()]
        });
    } catch (err) {
        console.error('❌ SETUP FAILED:', err);
        await loading.edit({ content: `❌ فشل الإعداد تلقائياً: ${err.message}` });
    }
});

// نظام الأوامر وقراءة بيانات الـ Web3
client.on('messageCreate', async (message) => {
    // تجاهل رسائل البوتات الأخرى والأعضاء إذا لم تبدأ الرسالة بـ !
    if (message.author.bot || !message.content.startsWith('!')) return;

    const args = message.content.slice(1).trim().split(/\s+/);
    const command = args.shift().toLowerCase();

    // أمر فحص أسعار العملات الرقمية من Binance
    if (command === 'price') {
        const symbol = args[0] || 'BNB'; // إذا لم يكتب عملة، سيفحص الـ BNB تلقائياً
        
        // إشعار مستخدم بجاري جلب البيانات لقربها من الطابع التقني
        const processingEmbed = await message.reply({
            embeds: [new EmbedBuilder()
                .setColor(COLORS.CYAN)
                .setDescription(`📡 **جاري الاتصال بـ Binance API لفحص زوج ${symbol.toUpperCase()}/USDT...**`)]
        });

        const price = await fetchBinancePrice(symbol);

        if (!price) {
            return processingEmbed.edit({
                embeds: [new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ خطأ في النظام')
                    .setDescription(`تعذر العثور على العملة \`${symbol.toUpperCase()}\` على منصة بينانس، أو أن رمز العملة غير صحيح.`)]
            });
        }

        // عرض السعر ببطاقة Cyberpunk Luxury احترافية
        const priceEmbed = new EmbedBuilder()
            .setColor(COLORS.GOLD)
            .setTitle(`📊 مـؤشـر الـسـوق الـرقـمـي | ${symbol.toUpperCase()}`)
            .setDescription(`تم تحديث البيانات الحية مباشرة من شبكة التداول الافتراضية.`)
            .addFields(
                { name: '🪙 العملة المستهدفة', value: `**${symbol.toUpperCase()}**`, inline: true },
                { name: '💵 السعر الحالي', value: `\`$${price}\` USDT`, inline: true },
                { name: '🌐 مصدر البيانات', value: 'Binance Central Index', inline: true }
            )
            .setThumbnail(message.guild.iconURL())
            .setFooter({ text: 'Aethera Network Core • Live Stats', iconURL: client.user.displayAvatarURL() })
            .setTimestamp();

        await processingEmbed.edit({ content: '', embeds: [priceEmbed] });
    }
});

client.once('ready', () => {
    console.log(`🟢 ${client.user.tag} online with Web3 capabilities!`);
    client.user.setActivity('Binance Market Index 📈', { type: 3 });
});

client.login(process.env.DISCORD_TOKEN);