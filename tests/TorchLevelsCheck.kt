package com.orbit.messenger

// Compile alongside TorchLevels.kt, then run TorchLevelsCheckKt on a JVM.
private class Phone(max:Int=5,saved:Int=3){
    var actual=0
    var fail=0
    var stuck=false
    var savedLevel=0
    var readError=false
    var notice:String?=null
    var displayed=0
    val requests=mutableListOf<Int>()
    val queue=mutableListOf<()->Unit>()
    val torch=TorchLevels(max,saved,
        write={n->
            requests.add(n)
            if(fail>0){fail--;error("Camera busy")}
            if(!stuck||n==0)actual=n
        },
        read={if(readError)error("unavailable") else actual},
        remember={savedLevel=it},
        show={n,msg->displayed=n;notice=msg},
        schedule={_,run->queue.add(run)},cancel={queue.clear()})
    fun settle(){
        var count=0
        while(queue.isNotEmpty()){check(++count<=4);queue.removeAt(0)()}
    }
    fun open(){torch.mode(false,true);settle()}
}
fun main(){
    for(start in listOf(20f,70f,139f,215f,260f)){
        for(end in listOf(0f,278f,start)){
            val phone=Phone()
            phone.open()
            val gesture=TorchSwipe(5,3,start,278f,104f)
            phone.torch.drag(gesture.move(end,true))
            phone.torch.flush()
            phone.settle()
            check(phone.actual==when(end){0f->5;278f->1;else->3})
            check(phone.torch.confirmed==phone.actual)
            check(0 !in phone.requests)
        }
    }
    val swipe=TorchSwipe(5,4,245f,304f,104f)
    check(swipe.move(30f)==1f)
    check(swipe.move(56f)==.75f)
    check(swipe.move(260f)==0f)
    check(swipe.move(234f)==.25f)
    check(TorchSwipe(2,1,150f,304f,104f).move(130f,true)==1f)
    check(TorchSwipe(2,2,150f,304f,104f).move(170f,true)==0f)
    check(TorchSwipe(2,2,150f,304f,104f).move(153f,true)>.5f)
    check(railLevel(0f,150f,16f)==1f)
    check(railLevel(75f,150f,16f)==.5f)
    check(railLevel(150f,150f,16f)==0f)
    check(screenPercent(40f,600f,1000)==100f)
    check(screenPercent(40f,-600f,1000)==5f)
    check(screenPercent(40f,0f,1000)==40f)
    for(max in listOf(2,3,5,10,100,255)){
        val phone=Phone(max,max)
        phone.open()
        with(phone){
            for(n in max downTo 1){
                torch.drag((n-1f)/(max-1))
                torch.flush()
                settle()
                check(actual==n&&displayed==n&&savedLevel==n)
            }
            torch.step(-1);settle()
            check(actual==1&&0 !in requests&&torch.confirmed==1)
            torch.power();settle();check(actual==0&&torch.confirmed==null)
            torch.power();settle();check(actual==1)
        }
    }
    with(Phone()){
        open()
        repeat(300){torch.choose(1+it%5)}
        torch.changed()
        check(requests==listOf(3)&&displayed==5)
        torch.flush();settle()
        check(actual==5&&requests==listOf(3,5))
        fail=1
        torch.choose(2);settle()
        check(actual==2&&savedLevel==2&&notice==null)
        fail=2
        torch.choose(1);settle()
        check(notice!=null&&actual==2&&torch.maximum==5)
        torch.choose(4);settle();check(actual==4)
        stuck=true
        torch.choose(1);settle()
        check(torch.confirmed==4)
        check(notice=="Requested 1 · phone reports 4 of 5"&&savedLevel==4)
        readError=true
        torch.choose(5);settle()
        check(notice!!.contains("didn’t confirm"))
        torch.choose(2);torch.flush()
        val old=queue.single()
        torch.power();old();settle();check(actual==0&&displayed==0)
        torch.changed();check(displayed==0)
        torch.choose(3);torch.detach();check(queue.isEmpty())
    }
    with(Phone(1)){
        open();torch.drag(0f);settle();check(actual==1)
        torch.power();check(actual==0)
    }
    println("PASS 375 levels, power isolation, coalescing, transient errors, driver mismatch and stale callbacks")
}
