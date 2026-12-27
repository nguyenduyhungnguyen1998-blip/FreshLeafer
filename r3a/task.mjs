// Inject the existing R0b decisionView. Only its calendar projection applies to free-text foods.
export function taskFor(decisionView, item, day) {
  const observed = item.observation ?? null
  const {expiry, labelDate, purchaseDate} = decisionView(
    {type:null, storage:null, bought:item.bought, exp:item.expiry},
    {day, interval:null, continuous:null, observed})
  const label = expiry !== null && expiry <= 0
  const storage = !item.place || item.place === 'room'
  const unread = observed === null
  const priority = label ? 0 : storage ? 1 : unread ? 2 : 3
  const place = {cool:'Ngăn mát', frozen:'Ngăn đông', room:'Nhiệt độ phòng', other:'Nơi khác'}[item.place]
  return {day, purchaseDate, labelDate, expiry, observed, label, storage, unread, priority,
    location:place ? 'Bạn ghi: '+place : 'Chưa ghi nơi bảo quản',
    action:['Kiểm tra hạn trên bao bì','Kiểm tra nơi bảo quản','Đọc ô màu','Mở phiếu'][priority]}
}
