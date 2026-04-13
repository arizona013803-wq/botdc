const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');

const REPORT_CHANNEL_ID = '1481743499152855081'; 

module.exports = {
    data: new SlashCommandBuilder()
        .setName('podsumowanie')
        .setDescription('Raport tygodniowy z czasem i zarobkami dla wszystkich pracowników')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        await interaction.deferReply({ flags: 64 });

        const all = db.getAllUsers ? db.getAllUsers() : [];
        if (!all.length) {
            await interaction.reply({ content: 'Brak danych do raportu.', flags: 64 });
            return;
        }

        const sorted = all
            .filter(u => u.total_duty > 0)
            .sort((a, b) => (b.total_duty || 0) - (a.total_duty || 0));

        const allRolesPay = db.getAllRolesPay();
        let description = '';
        let position = 1;

        for (const u of sorted) {
            const member = await interaction.guild.members.fetch(u.user_id).catch(() => null);
            let pay = 0;
            let roleName = 'Brak rangi';
            if (member) {
                const userRoles = member.roles.cache.map(r => r.id);
                const userRolePay = allRolesPay.find(r => userRoles.includes(r.role_id));
                pay = userRolePay ? Number(userRolePay.pay_per_hour) : 0;
                roleName = userRolePay ? userRolePay.role_name : 'Brak rangi';
            }

            const totalMinutes = Math.floor(u.total_duty / 1000 / 60);
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;
            const timeStr = `${hours}h ${minutes}m`;

            const salary = Math.round((u.total_duty / 1000 / 60 / 60) * pay);
            const salaryStr = `$${salary.toLocaleString('en-US')}`;

            description += `**${position}. <@${u.user_id}> | ${roleName} | 🕒 ${timeStr} | 💵 ${salaryStr}\n`;
            position++;
        }

        if (!description) description = 'Brak danych do raportu.';

        const now = new Date();
        const timeString = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });

        const embed = new EmbedBuilder()
            .setTitle('📊 Raport tygodniowy UwU Café')
            .setDescription(description)
            .setFooter({ text: `${timeString}` });

        const reportChannel = await interaction.guild.channels.fetch(REPORT_CHANNEL_ID);
        await reportChannel.send({ embeds: [embed] });

        db.clearAllUsers();

        await reportChannel.send('✅ Godziny zostały zresetowane po wygenerowaniu raportu.');

        await interaction.editReply({ content: 'Raport został wysłany na wybrany kanał, a godziny zostały zresetowane.', flags: 64 });
    }
};